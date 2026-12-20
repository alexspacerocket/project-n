import { TokenService } from '@nestjs/authentication';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { InternalAccountService } from '../../internal/account/account.service.js';
import type { Account } from '../../internal/account/account.types.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const mockUser: Account = {
    userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
    phone: '9001001234',
    login: 'petr_sidorov',
    firstName: 'Петр',
    lastName: 'Сидоров',
    balance: '0',
  };

  const tokenPair = {
    accessToken: 'access.jwt.token',
    refreshToken: 'refresh.opaque.token',
    expiresIn: 900,
  };

  let service: AuthService;
  let cacheManager: {
    get: ReturnType<typeof vi.fn>;
    set: ReturnType<typeof vi.fn>;
  };
  let accountServiceInternal: {
    verification: ReturnType<typeof vi.fn>;
    GetUsersByFilter: ReturnType<typeof vi.fn>;
  };
  let tokenService: {
    issue: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    revoke: ReturnType<typeof vi.fn>;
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
    tokenService = {
      issue: vi.fn().mockResolvedValue(tokenPair),
      refresh: vi.fn().mockResolvedValue(tokenPair),
      revoke: vi.fn().mockResolvedValue(true),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: CACHE_MANAGER, useValue: cacheManager },
        { provide: InternalAccountService, useValue: accountServiceInternal },
        { provide: TokenService, useValue: tokenService },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('login fetches userId from Account, caches it, and issues token pair on cache miss', async () => {
    accountServiceInternal.verification.mockResolvedValue(true);
    cacheManager.get.mockResolvedValue(undefined);
    accountServiceInternal.GetUsersByFilter.mockResolvedValue({ items: [mockUser], total: 1 });

    const result = await service.login({ login: mockUser.login, password: 'secretPassword123' });

    expect(cacheManager.get).toHaveBeenCalledWith(mockUser.login);
    expect(accountServiceInternal.GetUsersByFilter).toHaveBeenCalledWith({ login: mockUser.login });
    expect(cacheManager.set).toHaveBeenCalledWith(mockUser.login, mockUser.userId);
    expect(tokenService.issue).toHaveBeenCalledWith(mockUser.userId, { method: 'password' });
    expect(result).toEqual(tokenPair);
  });

  it('login uses cached userId without calling GetUsersByFilter on cache hit', async () => {
    accountServiceInternal.verification.mockResolvedValue(true);
    cacheManager.get.mockResolvedValue(mockUser.userId);

    const result = await service.login({ login: mockUser.login, password: 'secretPassword123' });

    expect(accountServiceInternal.GetUsersByFilter).not.toHaveBeenCalled();
    expect(cacheManager.set).not.toHaveBeenCalled();
    expect(tokenService.issue).toHaveBeenCalledWith(mockUser.userId, { method: 'password' });
    expect(result).toEqual(tokenPair);
  });

  it('login throws UnauthorizedException when credentials are invalid', async () => {
    accountServiceInternal.verification.mockResolvedValue(false);

    await expect(
      service.login({ login: mockUser.login, password: 'wrongPassword' }),
    ).rejects.toThrow(UnauthorizedException);

    expect(tokenService.issue).not.toHaveBeenCalled();
  });

  it('login throws NotFoundException when verified user is not found', async () => {
    accountServiceInternal.verification.mockResolvedValue(true);
    cacheManager.get.mockResolvedValue(undefined);
    accountServiceInternal.GetUsersByFilter.mockResolvedValue({ items: [], total: 0 });

    await expect(
      service.login({ login: mockUser.login, password: 'secretPassword123' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('refreshToken delegates rotation to TokenService.refresh', async () => {
    const result = await service.refreshToken({ refreshToken: 'old.refresh' });

    expect(tokenService.refresh).toHaveBeenCalledWith('old.refresh');
    expect(result).toEqual(tokenPair);
  });

  it('logout revokes refresh token via TokenService.revoke', async () => {
    await service.logout({ refreshToken: 'old.refresh' });

    expect(tokenService.revoke).toHaveBeenCalledWith('old.refresh');
  });
});
