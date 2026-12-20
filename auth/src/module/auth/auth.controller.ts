import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import {
  type JwtTokens,
  type RefreshJwtInput,
  refreshJwtSchema,
  type SignInInput,
  signInSchema,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Access and refresh JWT pair' })
  login(@Body({ schema: signInSchema }) body: SignInInput): Promise<JwtTokens> {
    return this.authService.login(body);
  }

  @Post('refresh/token')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Refreshed access and refresh JWT pair' })
  refreshToken(
    @Body({ schema: refreshJwtSchema }) body: RefreshJwtInput,
  ): Promise<JwtTokens> {
    return this.authService.refreshToken(body);
  }
}
