import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ResilienceLogger } from './account-resilience.js';
import { InternalAccountService } from './account.service.js';

@Module({
  imports: [HttpModule, ConfigModule],
  providers: [InternalAccountService, ResilienceLogger],
  exports: [InternalAccountService],
})
export class InternalAccountModule {}
