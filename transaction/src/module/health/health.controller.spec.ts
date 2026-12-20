import { getDrizzleToken } from '@nestjs/drizzle';
import { TerminusModule } from '@nestjs/terminus';
import { Test } from '@nestjs/testing';
import { DatabaseHealthIndicator } from './database.health.js';
import { HealthController } from './health.controller.js';

describe('HealthController (transaction)', () => {
  let controller: HealthController;
  let dbExecuteMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    dbExecuteMock = vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] });

    const moduleRef = await Test.createTestingModule({
      imports: [TerminusModule.forRoot({ gracefulShutdownTimeoutMs: 0 })],
      controllers: [HealthController],
      providers: [
        DatabaseHealthIndicator,
        { provide: getDrizzleToken(), useValue: { execute: dbExecuteMock } },
      ],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('returns ok for liveness probe without calling database', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(dbExecuteMock).not.toHaveBeenCalled();
  });

  it('checks database for readiness probe without leaking query output', async () => {
    const result = await controller.ready();

    expect(dbExecuteMock).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('ok');
    expect(result.info?.database.status).toBe('up');
    expect(result.info?.database).not.toHaveProperty('rows');
  });
});
