import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzleOptions } from './database.config.js';

@Module({
  imports: [
    ConfigModule,
    DrizzleModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => drizzleOptions(config),
    }),
  ],
  exports: [DrizzleModule],
})
export class DatabaseModule {}
