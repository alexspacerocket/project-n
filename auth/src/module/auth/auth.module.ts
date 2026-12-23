import { Module } from '@nestjs/common';
import { InternalAccountModule } from '../../internal/account/account.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { ValkeyRefreshTokenStore } from './valkey-refresh-token.store.js';

@Module({
  imports: [InternalAccountModule],
  controllers: [AuthController],
  providers: [AuthService, ValkeyRefreshTokenStore],
})
export class AuthModule {}
