import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { InternalAccountService } from './account.service.js';
import type { GetUsersResponse } from './account.types.js';

describe('InternalAccountService', () => {
  const accountUrl = 'http://localhost:9000/api/account';
  let service: InternalAccountService;
  let getMock: ReturnType<typeof vi.fn>;
  let postMock: ReturnType<typeof vi.fn>;
  let getOrThrowMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    getMock = vi.fn();
    postMock = vi.fn();
    getOrThrowMock = vi.fn().mockReturnValue(accountUrl);

    const moduleRef = await Test.createTestingModule({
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

  it('calls POST /user/verification with credentials in body and returns response data', async () => {
    const params = { login: 'petr_sidorov', password: 'secretPassword123' };
    postMock.mockResolvedValue({ data: true });

    const result = await service.verification(params);

    expect(getOrThrowMock).toHaveBeenCalledWith('ACCOUNT_URL');
    expect(postMock).toHaveBeenCalledWith(`${accountUrl}/user/verification`, params);
    expect(result).toBe(true);
  });

  it('calls /user with filter params and returns response data', async () => {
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

    expect(getOrThrowMock).toHaveBeenCalledWith('ACCOUNT_URL');
    expect(getMock).toHaveBeenCalledWith(`${accountUrl}/user`, { params });
    expect(result).toEqual(responseData);
  });
});
