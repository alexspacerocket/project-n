import type { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import type { ConfigService } from '@nestjs/config';
import { describe, it, vi } from 'vitest';
import {
  type ValkeyRefreshTokenClient,
  ValkeyRefreshTokenStore,
} from './valkey-refresh-token.store.js';

function createFakeValkeyClient(): ValkeyRefreshTokenClient {
  const strings = new Map<string, string>();
  const sets = new Map<string, Set<string>>();
  const expiries = new Map<string, number>();

  const isExpired = (key: string): boolean => {
    const exp = expiries.get(key);
    if (exp !== undefined && Date.now() >= exp) {
      strings.delete(key);
      sets.delete(key);
      expiries.delete(key);
      return true;
    }
    return false;
  };

  return {
    isOpen: true,
    connect: () => Promise.resolve(),
    quit: () => Promise.resolve(),
    get: (key) => Promise.resolve(isExpired(key) ? null : (strings.get(key) ?? null)),
    set: (key, value, options) => {
      strings.set(key, value);
      if (options?.PX !== undefined) {
        expiries.set(key, Date.now() + options.PX);
      } else {
        expiries.delete(key);
      }
      return Promise.resolve('OK');
    },
    exists: (key) => Promise.resolve(!isExpired(key) && strings.has(key) ? 1 : 0),
    sAdd: (key, value) => {
      isExpired(key);
      let set = sets.get(key);
      if (!set) {
        set = new Set<string>();
        sets.set(key, set);
      }
      const had = set.has(value);
      set.add(value);
      return Promise.resolve(had ? 0 : 1);
    },
    sMembers: (key) =>
      Promise.resolve(isExpired(key) ? [] : Array.from(sets.get(key) ?? [])),
    sRem: (key, value) => {
      if (isExpired(key)) {
        return Promise.resolve(0);
      }
      return Promise.resolve(sets.get(key)?.delete(value) ? 1 : 0);
    },
    pExpire: (key, ttlMs) => {
      if (isExpired(key) || (!strings.has(key) && !sets.has(key))) {
        return Promise.resolve(0);
      }
      expiries.set(key, Date.now() + ttlMs);
      return Promise.resolve(1);
    },
    // Synchronous execution mirrors Redis/Valkey single-threaded Lua script atomicity.
    eval: (_script, options) => {
      const key = options.keys[0];
      const usedAtIso = options.arguments[0];
      if (!key || !usedAtIso || isExpired(key)) {
        return Promise.resolve(0);
      }
      const raw = strings.get(key);
      if (!raw) {
        return Promise.resolve(0);
      }
      const record = JSON.parse(raw) as Record<string, unknown>;
      if (record.usedAt !== undefined) {
        return Promise.resolve(0);
      }
      record.usedAt = usedAtIso;
      strings.set(key, JSON.stringify(record));
      return Promise.resolve(1);
    },
  };
}

function createStore(): ValkeyRefreshTokenStore {
  const config = {
    getOrThrow: vi.fn(),
  } as unknown as ConfigService;
  const storage = {
    registerSource: vi.fn(),
  } as unknown as AuthenticationStorage;

  return new ValkeyRefreshTokenStore(config, storage, createFakeValkeyClient());
}

describe('ValkeyRefreshTokenStore contract', () => {
  const cases = authenticationStoreContract(
    () => ({ refreshTokens: createStore() }),
    { contracts: ['refreshTokens'], concurrent: true },
  );

  for (const testCase of cases) {
    it(testCase.name, () => testCase.run());
  }
});
