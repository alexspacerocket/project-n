import { createClient } from '@keyv/redis';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const VALKEY_REFRESH_TOKEN_CLIENT = Symbol('VALKEY_REFRESH_TOKEN_CLIENT');

export interface ValkeyRefreshTokenClient {
  readonly isOpen: boolean;
  connect(): Promise<unknown>;
  quit(): Promise<unknown>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options?: { PX?: number }): Promise<unknown>;
  exists(key: string): Promise<number>;
  sAdd(key: string, value: string): Promise<number>;
  sMembers(key: string): Promise<string[]>;
  sRem(key: string, value: string): Promise<number>;
  pExpire(key: string, ttlMs: number): Promise<number>;
  eval(
    script: string,
    options: { keys: string[]; arguments: string[] },
  ): Promise<unknown>;
}

interface SerializedRefreshTokenRecord {
  id: string;
  familyId: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  familyExpiresAt: string;
  usedAt?: string;
  claims?: Record<string, unknown>;
}

const TOKEN_PREFIX = 'auth:rt:';
const REVOKED_FAMILY_PREFIX = 'auth:rt:revoked:';
const USER_FAMILIES_PREFIX = 'auth:rt:user:';
const MIN_TTL_MS = 60_000;
const REVOKED_FAMILY_TTL_MS = 35 * 24 * 60 * 60 * 1000;

const MARK_USED_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
local rec = cjson.decode(raw)
if rec['usedAt'] ~= nil then return 0 end
rec['usedAt'] = ARGV[1]
local ttl = redis.call('PTTL', KEYS[1])
if ttl > 0 then
  redis.call('SET', KEYS[1], cjson.encode(rec), 'PX', ttl)
else
  redis.call('SET', KEYS[1], cjson.encode(rec))
end
return 1
`;

@Injectable()
export class ValkeyRefreshTokenStore
  implements RefreshTokenStore, OnModuleDestroy
{
  private readonly logger = new Logger(ValkeyRefreshTokenStore.name);
  private readonly ownsClient: boolean;
  private readonly client: ValkeyRefreshTokenClient;
  private connectPromise?: Promise<void>;

  constructor(
    config: ConfigService,
    storage: AuthenticationStorage,
    @Optional()
    @Inject(VALKEY_REFRESH_TOKEN_CLIENT)
    customClient?: ValkeyRefreshTokenClient,
  ) {
    if (customClient) {
      this.client = customClient;
      this.ownsClient = false;
    } else {
      const host = config.getOrThrow<string>('REDIS_HOST');
      const port = config.getOrThrow<number | string>('REDIS_PORT');
      const password = config.getOrThrow<string>('REDIS_PASSWORD');
      const url = `redis://:${encodeURIComponent(password)}@${host}:${port}`;
      const created = createClient({ url });
      created.on('error', (error: unknown) => {
        this.logger.error('Valkey refresh token client error', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
      this.client = created;
      this.ownsClient = true;
    }

    // Must be registered synchronously in the constructor before
    // AuthenticationModule.onModuleInit() locks storage.
    storage.registerSource({ refreshTokens: this });
  }

  private async getClient(): Promise<ValkeyRefreshTokenClient> {
    if (this.client.isOpen) {
      return this.client;
    }
    this.connectPromise ??= this.client
      .connect()
      .then(() => undefined)
      .finally(() => {
        this.connectPromise = undefined;
      });
    await this.connectPromise;
    return this.client;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.ownsClient && this.client.isOpen) {
      await this.client.quit();
    }
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const client = await this.getClient();
    const raw = await client.get(TOKEN_PREFIX + id);
    if (!raw) {
      return undefined;
    }
    return this.deserialize(raw);
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const client = await this.getClient();
    const ttlMs = Math.max(
      record.familyExpiresAt.getTime() - Date.now(),
      record.familyExpiresAt.getTime() - record.createdAt.getTime(),
      MIN_TTL_MS,
    );
    const userKey = USER_FAMILIES_PREFIX + record.userId;

    await client.set(TOKEN_PREFIX + record.id, this.serialize(record), {
      PX: ttlMs,
    });
    await client.sAdd(userKey, record.familyId);
    await client.pExpire(userKey, ttlMs);
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const client = await this.getClient();
    const result = await client.eval(MARK_USED_LUA, {
      keys: [TOKEN_PREFIX + id],
      arguments: [at.toISOString()],
    });
    return Number(result) === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    const client = await this.getClient();
    await client.set(REVOKED_FAMILY_PREFIX + familyId, '1', {
      PX: REVOKED_FAMILY_TTL_MS,
    });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const client = await this.getClient();
    return (await client.exists(REVOKED_FAMILY_PREFIX + familyId)) > 0;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    const client = await this.getClient();
    const userKey = USER_FAMILIES_PREFIX + userId;
    const families = await client.sMembers(userKey);

    for (const familyId of families) {
      await this.revokeRefreshTokenFamily(familyId);
      await client.sRem(userKey, familyId);
    }
  }

  private serialize(record: RefreshTokenRecord): string {
    const payload: SerializedRefreshTokenRecord = {
      id: record.id,
      familyId: record.familyId,
      userId: record.userId,
      createdAt: record.createdAt.toISOString(),
      expiresAt: record.expiresAt.toISOString(),
      familyExpiresAt: record.familyExpiresAt.toISOString(),
    };
    if (record.usedAt !== undefined) {
      payload.usedAt = record.usedAt.toISOString();
    }
    if (record.claims !== undefined) {
      payload.claims = record.claims;
    }
    return JSON.stringify(payload);
  }

  private deserialize(raw: string): RefreshTokenRecord {
    const parsed = JSON.parse(raw) as SerializedRefreshTokenRecord;
    const record: RefreshTokenRecord = {
      id: parsed.id,
      familyId: parsed.familyId,
      userId: parsed.userId,
      createdAt: new Date(parsed.createdAt),
      expiresAt: new Date(parsed.expiresAt),
      familyExpiresAt: new Date(parsed.familyExpiresAt),
    };
    if (parsed.usedAt !== undefined) {
      record.usedAt = new Date(parsed.usedAt);
    }
    if (parsed.claims !== undefined) {
      record.claims = parsed.claims;
    }
    return record;
  }
}
