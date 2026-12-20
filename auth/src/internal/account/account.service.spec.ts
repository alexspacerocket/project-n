import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { ResilienceModule } from '@nestjs/resilience';
import { Test } from '@nestjs/testing';
import { AxiosError, AxiosHeaders } from 'axios';
import { isTransientAccountError } from './account-resilience.js';
import { InternalAccountService } from './account.service.js';
import type { GetUsersResponse } from './account.types.js';

describe('InternalAccountService', () => {
  const accountUrl = 'http://localhost:9000/api/account';
  const apiKey = 'dev-internal-api-key-at-least-32-bytes-long!';
  let service: InternalAccountService;
  let getMock: ReturnType<typeof vi.fn>;
  let postMock: ReturnType<typeof vi.fn>;
  let getOrThrowMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    getMock = vi.fn();
    postMock = vi.fn();
    getOrThrowMock = vi.fn((key: string) =>
      key === 'ACCOUNT_URL' ? accountUrl : apiKey,
    );

    const moduleRef = await Test.createTestingModule({
      imports: [
        ResilienceModule.forRoot({
          presets: {
            account: {
              timeout: '1s',
              retry: {
                attempts: 2,
                backoff: { delay: '1ms', maxDelay: '5ms', jitter: 'none' },
                retryIf: isTransientAccountError,
              },
              circuitBreaker: {
                failureRateThreshold: 50,
                minimumCalls: 5,
                openDuration: '15s',
                recordIf: isTransientAccountError,
              },
            },
          },
        }),
      ],
      providers: [
        InternalAccountService,
        {
          provide: ConfigService,
          useValue: { getOrThrow: getOrThrowMock },
        },
        {
          provide: HttpService,
          useValue: { axiosRef: { get: getMock, post: postMock } },
        },
      ],
    }).compile();

    service = moduleRef.get(InternalAccountService);
  });

  it('calls POST /user/verification with credentials in body, internal API key header, and AbortSignal', async () => {
    const params = { login: 'petr_sidorov', password: 'secretPassword123' };
    postMock.mockResolvedValue({ data: true });

    const result = await service.verification(params);

    expect(postMock).toHaveBeenCalledWith(`${accountUrl}/user/verification`, params, {
      headers: { 'x-internal-api-key': apiKey },
      signal: expect.any(AbortSignal),
    });
    expect(result).toBe(true);
  });

  it('calls GET /user with filter params, internal API key header, and AbortSignal', async () => {
    const params = { login: 'petr_sidorov' };
    const responseData: GetUsersResponse = {
      items: [
        {
          userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
          phone: '9001001234',
          login: 'petr_sidorov',
          firstName: 'Петр',
          lastName: 'Сидоров',
          balance: '0',
        },
      ],
      total: 1,
    };
    getMock.mockResolvedValue({ data: responseData });

    const result = await service.GetUsersByFilter(params);

    expect(getMock).toHaveBeenCalledWith(`${accountUrl}/user`, {
      params,
      headers: { 'x-internal-api-key': apiKey },
      signal: expect.any(AbortSignal),
    });
    expect(result).toEqual(responseData);
  });

  it('retries once on transient 503 error and succeeds', async () => {
    const params = { login: 'petr_sidorov', password: 'secretPassword123' };
    const headers = new AxiosHeaders();
    const serverError = new AxiosError(
      'Service Unavailable',
      'ERR_BAD_RESPONSE',
      { headers },
      undefined,
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers,
        config: { headers },
        data: {},
      },
    );
    postMock.mockRejectedValueOnce(serverError).mockResolvedValueOnce({ data: true });

    const result = await service.verification(params);

    expect(postMock).toHaveBeenCalledTimes(2);
    expect(result).toBe(true);
  });

  it('does not retry on 4xx client error', async () => {
    const params = { login: 'petr_sidorov' };
    const headers = new AxiosHeaders();
    const unauthorizedError = new AxiosError(
      'Unauthorized',
      'ERR_BAD_REQUEST',
      { headers },
      undefined,
      {
        status: 401,
        statusText: 'Unauthorized',
        headers,
        config: { headers },
        data: {},
      },
    );
    getMock.mockRejectedValueOnce(unauthorizedError);

    await expect(service.GetUsersByFilter(params)).rejects.toThrow('Unauthorized');
    expect(getMock).toHaveBeenCalledTimes(1);
  });
});
