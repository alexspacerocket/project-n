import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { TerminusModule } from '@nestjs/terminus';
import { Test } from '@nestjs/testing';
import { CacheHealthIndicator } from './cache.health.js';
import { HealthController } from './health.controller.js';

describe('HealthController (auth)', () => {
  let controller: HealthController;
  let cacheGetMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    cacheGetMock = vi.fn().mockResolvedValue(undefined);

    const moduleRef = await Test.createTestingModule({
      imports: [TerminusModule.forRoot({ gracefulShutdownTimeoutMs: 0 })],
      controllers: [HealthController],
      providers: [
        CacheHealthIndicator,
        { provide: CACHE_MANAGER, useValue: { get: cacheGetMock } },
      ],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('returns ok for liveness probe without calling cache', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(cacheGetMock).not.toHaveBeenCalled();
  });

  it('checks cache for readiness probe', async () => {
    const result = await controller.ready();

    expect(cacheGetMock).toHaveBeenCalledWith('__health__');
    expect(result.status).toBe('ok');
    expect(result.info?.cache.status).toBe('up');
  });
});
