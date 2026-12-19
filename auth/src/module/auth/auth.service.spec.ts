import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { InternalAccountService } from '../../internal/account/account.service.js';
import type { Account } from '../../internal/account/account.types.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const testConfig: Record<string, string> = {
    JWT_ALG: 'HS256',
    JWT_ACCESS_SECRET: 'testAccessSecret',
    JWT_ACCESS_EXP: '1h',
    JWT_REFRESH_SECRET: 'testRefreshSecret',
    JWT_REFRESH_EXP: '24h',
  };

  const mockUser: Account = {
    userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
    phone: '9001001234',
    login: 'petr_sidorov',
    firstName: 'Петр',
    lastName: 'Сидоров',
    middleName: '',
    password: '',
  };

  let service: AuthService;
  let jwtService: JwtService;
  let cacheManager: {
    get: ReturnType<typeof vi.fn>;
    set: ReturnType<typeof vi.fn>;
  };
  let accountServiceInternal: {
    verification: ReturnType<typeof vi.fn>;
    GetUsersByFilter: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    cacheManager = {
      get: vi.fn(),
      set: vi.fn().mockResolvedValue(undefined),
    };
    accountServiceInternal = {
      verification: vi.fn(),
      GetUsersByFilter: vi.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule],
      providers: [
        AuthService,
        {
          provide: CACHE_MANAGER,
          useValue: cacheManager,
        },
        {
          provide: InternalAccountService,
          useValue: accountServiceInternal,
        },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: vi.fn((key: string) => {
              const value = testConfig[key];
              if (!value) {
                throw new Error(`Missing config key: ${key}`);
              }
              return value;
            }),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
    jwtService = moduleRef.get(JwtService);
  });

  it('login fetches userId from Account and caches login -> userId on cache miss', async () => {
    accountServiceInternal.verification.mockResolvedValue(true);
    cacheManager.get.mockResolvedValue(undefined);
    accountServiceInternal.GetUsersByFilter.mockResolvedValue({
      items: [mockUser],
      total: 1,
    });

    const result = await service.login({
      login: mockUser.login,
      password: 'secretPassword123',
    });

    const accessPayload = jwtService.verify<{ userId: string; login: string }>(
      result.access,
      { secret: testConfig.JWT_ACCESS_SECRET, algorithms: ['HS256'] },
    );
    const refreshPayload = jwtService.verify<{ userId: string; login: string }>(
      result.refresh,
      { secret: testConfig.JWT_REFRESH_SECRET, algorithms: ['HS256'] },
    );

    expect(cacheManager.get).toHaveBeenCalledWith(mockUser.login);
    expect(accountServiceInternal.GetUsersByFilter).toHaveBeenCalledWith({
      login: mockUser.login,
    });
    expect(cacheManager.set).toHaveBeenCalledWith(
      mockUser.login,
      mockUser.userId,
    );
    expect(accessPayload.userId).toBe(mockUser.userId);
    expect(accessPayload.login).toBe(mockUser.login);
    expect(refreshPayload.userId).toBe(mockUser.userId);
    expect(refreshPayload.login).toBe(mockUser.login);
  });

  it('login uses cached userId from Redis without calling Account on cache hit', async () => {
    accountServiceInternal.verification.mockResolvedValue(true);
    cacheManager.get.mockResolvedValue(mockUser.userId);

    const result = await service.login({
      login: mockUser.login,
      password: 'secretPassword123',
    });

    const accessPayload = jwtService.verify<{ userId: string; login: string }>(
      result.access,
      { secret: testConfig.JWT_ACCESS_SECRET, algorithms: ['HS256'] },
    );
    const refreshPayload = jwtService.verify<{ userId: string; login: string }>(
      result.refresh,
      { secret: testConfig.JWT_REFRESH_SECRET, algorithms: ['HS256'] },
    );

    expect(cacheManager.get).toHaveBeenCalledWith(mockUser.login);
    expect(accountServiceInternal.GetUsersByFilter).not.toHaveBeenCalled();
    expect(cacheManager.set).not.toHaveBeenCalled();
    expect(accessPayload.userId).toBe(mockUser.userId);
    expect(accessPayload.login).toBe(mockUser.login);
    expect(refreshPayload.userId).toBe(mockUser.userId);
    expect(refreshPayload.login).toBe(mockUser.login);
  });

  it('login throws UnauthorizedException when password verification fails', async () => {
    accountServiceInternal.verification.mockResolvedValue(false);

    await expect(
      service.login({
        login: mockUser.login,
        password: 'wrongPassword',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(cacheManager.get).not.toHaveBeenCalled();
    expect(accountServiceInternal.GetUsersByFilter).not.toHaveBeenCalled();
    expect(cacheManager.set).not.toHaveBeenCalled();
  });

  it('refreshToken verifies token, checks user existence, and returns a new token pair', async () => {
    const existingRefresh = jwtService.sign(
      { userId: mockUser.userId, login: mockUser.login },
      {
        secret: testConfig.JWT_REFRESH_SECRET,
        algorithm: 'HS256',
        expiresIn: '24h',
      },
    );
    accountServiceInternal.GetUsersByFilter.mockResolvedValue({
      items: [mockUser],
      total: 1,
    });

    const result = await service.refreshToken({ refresh: existingRefresh });

    expect(accountServiceInternal.GetUsersByFilter).toHaveBeenCalledWith({
      userIds: [mockUser.userId],
    });
    const accessPayload = jwtService.verify<{ userId: string; login: string }>(
      result.access,
      { secret: testConfig.JWT_ACCESS_SECRET, algorithms: ['HS256'] },
    );
    expect(accessPayload.userId).toBe(mockUser.userId);
    expect(accessPayload.login).toBe(mockUser.login);
    expect(result.refresh).toEqual(expect.any(String));
  });

  it('refreshToken throws UnauthorizedException for an invalid refresh token', async () => {
    const badToken = jwtService.sign(
      { userId: mockUser.userId, login: mockUser.login },
      {
        secret: 'wrongSecret',
        algorithm: 'HS256',
        expiresIn: '24h',
      },
    );

    await expect(service.refreshToken({ refresh: badToken })).rejects.toThrow(
      UnauthorizedException,
    );

    expect(accountServiceInternal.GetUsersByFilter).not.toHaveBeenCalled();
  });

  it('refreshToken throws NotFoundException when user no longer exists', async () => {
    const validRefresh = jwtService.sign(
      { userId: mockUser.userId, login: mockUser.login },
      {
        secret: testConfig.JWT_REFRESH_SECRET,
        algorithm: 'HS256',
        expiresIn: '24h',
      },
    );
    accountServiceInternal.GetUsersByFilter.mockResolvedValue({
      items: [],
      total: 0,
    });

    await expect(
      service.refreshToken({ refresh: validRefresh }),
    ).rejects.toThrow(new NotFoundException('User not found'));
  });
});
