import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { KafkaModule } from '@project-n/shared/kafka';
import { transactionEnvSchema } from '../config/app.config.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { TransactionModule } from './transaction/transaction.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'transaction',
      http: {
        ignore: ['/health', '/ready'],
      },
    }),
    // Loads .env variables, validates them at startup, and exposes ConfigService globally
    ConfigModule.forRoot({ isGlobal: true, validationSchema: transactionEnvSchema }),
    // AuthenticationModule MUST be imported before AuthorizationModule (guard execution order)
    AuthenticationModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        accessToken: {
          key: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        },
        refreshToken: false,
      }),
    }),
    AuthorizationModule.forRoot(),
    // RateLimitModule MUST be imported after AuthenticationModule/AuthorizationModule
    RateLimitModule,
    DatabaseModule,
    KafkaModule,
    HealthModule,
    TransactionModule,
  ],
})
export class AppModule {}
