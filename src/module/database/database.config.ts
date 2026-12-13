import { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import migrations from './migrations/index.js';

export const databaseOptions = (config: ConfigService): TypeOrmModuleOptions => ({
  type: config.getOrThrow<'postgres'>('DB_TYPE'),
  host: config.getOrThrow<string>('DB_HOST'),
  port: Number(config.getOrThrow<string>('DB_PORT')),
  username: config.getOrThrow<string>('DB_USERNAME'),
  password: config.getOrThrow<string>('DB_PASSWORD'),
  database: config.getOrThrow<string>('DB_DATABASE'),
  logging: config.get<string>('DB_LOGGING') === 'true',
  synchronize: false,
  migrationsRun: config.get<string>('DB_MIGRATIONS_RUN') === 'true',
  migrationsTableName: config.get<string>('DB_MIGRATIONS_TABLE_NAME'),
  migrations,
  autoLoadEntities: true,
});
