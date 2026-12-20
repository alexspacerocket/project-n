import { TokenService } from '@nestjs/authentication';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Cache } from 'cache-manager';
import { InternalAccountService } from '../../internal/account/account.service.js';
import type {
  RefreshTokenInput,
  SignInInput,
  TokenPairResponse,
} from './auth.schemas.js';

@Injectable()
export class AuthService {
  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly accountServiceInternal: InternalAccountService,
    private readonly tokenService: TokenService,
  ) {}

  async login(params: SignInInput): Promise<TokenPairResponse> {
    const isPasswordCorrect =
      await this.accountServiceInternal.verification(params);

    if (!isPasswordCorrect) {
      throw new UnauthorizedException('Invalid login or password');
    }

    let userId = await this.cacheManager.get<string>(params.login);

    if (!userId) {
      const { items: users } =
        await this.accountServiceInternal.GetUsersByFilter({
          login: params.login,
        });

      if (!users.length) {
        throw new NotFoundException('User not found');
      }

      userId = users[0].userId;
      await this.cacheManager.set(params.login, userId);
    }

    return this.tokenService.issue(userId, { method: 'password' });
  }

  refreshToken(params: RefreshTokenInput): Promise<TokenPairResponse> {
    return this.tokenService.refresh(params.refreshToken);
  }

  async logout(params: RefreshTokenInput): Promise<void> {
    await this.tokenService.revoke(params.refreshToken);
  }
}
