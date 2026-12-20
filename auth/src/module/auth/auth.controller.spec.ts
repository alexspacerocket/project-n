import { Test } from '@nestjs/testing';
import { AuthController } from './auth.controller.js';
import type { JwtTokens } from './auth.schemas.js';
import { AuthService } from './auth.service.js';

describe('AuthController', () => {
  const tokenPair: JwtTokens = {
    access: 'access.jwt.token',
    refresh: 'refresh.jwt.token',
  };

  let controller: AuthController;
  let authService: {
    login: ReturnType<typeof vi.fn>;
    refreshToken: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    authService = {
      login: vi.fn(),
      refreshToken: vi.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authService,
        },
      ],
    }).compile();

    controller = moduleRef.get(AuthController);
  });

  it('login delegates to AuthService.login and returns token pair', async () => {
    const dto = { login: 'petr_sidorov', password: 'secretPassword123' };
    authService.login.mockResolvedValue(tokenPair);

    const result = await controller.login(dto);

    expect(authService.login).toHaveBeenCalledWith(dto);
    expect(result).toEqual(tokenPair);
  });

  it('refreshToken delegates to AuthService.refreshToken and returns token pair', async () => {
    const dto = { refresh: 'existing.refresh.token' };
    authService.refreshToken.mockResolvedValue(tokenPair);

    const result = await controller.refreshToken(dto);

    expect(authService.refreshToken).toHaveBeenCalledWith(dto);
    expect(result).toEqual(tokenPair);
  });
});
