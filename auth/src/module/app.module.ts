import { createKeyv } from '@keyv/redis';
import { AuthenticationModule, type Duration } from '@nestjs/authentication';
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { authEnvSchema } from '../config/app.config.js';
import { InternalAccountModule } from '../internal/account/account.module.js';
import { AuthModule } from './auth/auth.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'auth',
    }),
    // Loads .env variables, validates them at startup, and exposes ConfigService globally
    ConfigModule.forRoot({ isGlobal: true, validationSchema: authEnvSchema }),
    AuthenticationModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        accessToken: {
          key: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
          ttl: config.getOrThrow<Duration>('JWT_ACCESS_EXP'),
        },
        refreshToken: {
          ttl: config.getOrThrow<Duration>('JWT_REFRESH_EXP'),
        },
      }),
    }),
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.getOrThrow<string>('REDIS_HOST');
        const port = config.getOrThrow<string>('REDIS_PORT');
        const password = config.getOrThrow<string>('REDIS_PASSWORD');
        const redisUrl = `redis://:${encodeURIComponent(password)}@${host}:${port}`;

        return {
          stores: [createKeyv(redisUrl)],
        };
      },
    }),
    InternalAccountModule,
    AuthModule,
  ],
})
export class AppModule {}
