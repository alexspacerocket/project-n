import { Public } from '@nestjs/authentication';
import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  type RefreshTokenInput,
  refreshTokenSchema,
  type SignInInput,
  signInSchema,
  type TokenPairResponse,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';

@Public()
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOkResponse({ description: 'Access JWT and rotating refresh token pair' })
  login(@Body({ schema: signInSchema }) body: SignInInput): Promise<TokenPairResponse> {
    return this.authService.login(body);
  }

  @Post('refresh/token')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Rotated access JWT and refresh token pair' })
  refreshToken(
    @Body({ schema: refreshTokenSchema }) body: RefreshTokenInput,
  ): Promise<TokenPairResponse> {
    return this.authService.refreshToken(body);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Refresh token family revoked' })
  logout(@Body({ schema: refreshTokenSchema }) body: RefreshTokenInput): Promise<void> {
    return this.authService.logout(body);
  }
}
