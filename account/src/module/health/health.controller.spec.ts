import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { getDrizzleToken } from '@nestjs/drizzle';
import { TerminusModule } from '@nestjs/terminus';
import { Test } from '@nestjs/testing';
import { CacheHealthIndicator } from './cache.health.js';
import { DatabaseHealthIndicator } from './database.health.js';
import { HealthController } from './health.controller.js';

describe('HealthController (account)', () => {
  let controller: HealthController;
  let dbExecuteMock: ReturnType<typeof vi.fn>;
  let cacheGetMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    dbExecuteMock = vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] });
    cacheGetMock = vi.fn().mockResolvedValue(undefined);

    const moduleRef = await Test.createTestingModule({
      imports: [TerminusModule.forRoot({ gracefulShutdownTimeoutMs: 0 })],
      controllers: [HealthController],
      providers: [
        DatabaseHealthIndicator,
        CacheHealthIndicator,
        { provide: getDrizzleToken(), useValue: { execute: dbExecuteMock } },
        { provide: CACHE_MANAGER, useValue: { get: cacheGetMock } },
      ],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('returns ok for liveness probe without calling dependencies', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(dbExecuteMock).not.toHaveBeenCalled();
    expect(cacheGetMock).not.toHaveBeenCalled();
  });

  it('checks database and cache for readiness probe without leaking query output', async () => {
    const result = await controller.ready();

    expect(dbExecuteMock).toHaveBeenCalledTimes(1);
    expect(cacheGetMock).toHaveBeenCalledWith('__health__');
    expect(result.status).toBe('ok');
    expect(result.info?.database.status).toBe('up');
    expect(result.info?.database).not.toHaveProperty('rows');
    expect(result.info?.cache.status).toBe('up');
  });
});
