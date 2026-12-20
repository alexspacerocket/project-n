import { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

// Builds TypeORM PostgreSQL connection options from ConfigService for the runtime app.
export const databaseOptions = (config: ConfigService): TypeOrmModuleOptions => {
  const logging = config.get<boolean | string>('DB_LOGGING');
  const migrationsRun = config.get<boolean | string>('DB_MIGRATIONS_RUN');

  return {
    type: config.getOrThrow<'postgres'>('DB_TYPE'),
    host: config.getOrThrow<string>('DB_HOST'),
    port: Number(config.getOrThrow<number | string>('DB_PORT')),
    username: config.getOrThrow<string>('DB_USERNAME'),
    password: config.getOrThrow<string>('DB_PASSWORD'),
    database: config.getOrThrow<string>('DB_DATABASE'),
    logging: logging === true || logging === 'true',
    // Disable schema auto-sync to prevent accidental data loss; manage schema changes via migrations
    synchronize: false,
    migrationsRun: migrationsRun === true || migrationsRun === 'true',
    migrationsTableName: config.get<string>('DB_MIGRATIONS_TABLE_NAME'),
    migrations: [config.get<string>('DB_MIGRATIONS') ?? 'dist/module/database/migrations/*.js'],
    // Automatically load entities registered via TypeOrmModule.forFeature()
    autoLoadEntities: true,
  };
};
