import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { KafkaModule } from '../config/kafka/kafka.module.js';
import { DatabaseModule } from './database/database.module.js';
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
    }),
    // Loads .env variables and makes ConfigService globally available across modules
    ConfigModule.forRoot({ isGlobal: true }),
    // Connects TypeORM to PostgreSQL (options are resolved via ConfigService)
    DatabaseModule,
    KafkaModule,
    TransactionModule,
  ],
})
export class AppModule {}
