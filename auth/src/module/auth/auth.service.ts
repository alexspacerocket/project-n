import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import type { Cache } from 'cache-manager';
import { InternalAccountService } from '../../internal/account/account.service.js';
import type { JwtDto, RefreshJwtDto } from './dto/jwt.dto.js';
import type { SignInDto } from './dto/sign-in.dto.js';

type JwtPayload = {
  userId: string;
  login: string;
};

@Injectable()
export class AuthService {
  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly accountServiceInternal: InternalAccountService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) { }

  async login(params: SignInDto): Promise<JwtDto> {
    const isPasswordCorrect =
      await this.accountServiceInternal.verification(params);

    if (!isPasswordCorrect) {
      throw new UnauthorizedException();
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

    return this.generateTokens({
      login: params.login,
      userId,
    });
  }

  async refreshToken(params: RefreshJwtDto): Promise<JwtDto> {
    let jwtPayload: JwtPayload;
    const algorithm =
      this.config.getOrThrow<NonNullable<JwtSignOptions['algorithm']>>(
        'JWT_ALG',
      );

    try {
      jwtPayload = this.jwtService.verify<JwtPayload>(params.refresh, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        algorithms: [algorithm],
      });
    } catch {
      throw new UnauthorizedException();
    }

    const { items: users } = await this.accountServiceInternal.GetUsersByFilter({
      userIds: [jwtPayload.userId],
    });

    if (!users.length) {
      throw new NotFoundException('User not found');
    }

    return this.generateTokens({
      login: users[0].login,
      userId: users[0].userId,
    });
  }

  private generateTokens(payload: JwtPayload): JwtDto {
    const algorithm =
      this.config.getOrThrow<NonNullable<JwtSignOptions['algorithm']>>(
        'JWT_ALG',
      );

    const access = this.jwtService.sign(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      algorithm,
      expiresIn:
        this.config.getOrThrow<NonNullable<JwtSignOptions['expiresIn']>>(
          'JWT_ACCESS_EXP',
        ),
    });

    const refresh = this.jwtService.sign(payload, {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      algorithm,
      expiresIn:
        this.config.getOrThrow<NonNullable<JwtSignOptions['expiresIn']>>(
          'JWT_REFRESH_EXP',
        ),
    });

    return {
      access,
      refresh,
    };
  }
}
