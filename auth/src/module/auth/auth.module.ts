import { Module } from '@nestjs/common';
import { InternalAccountModule } from '../../internal/account/account.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [InternalAccountModule],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
