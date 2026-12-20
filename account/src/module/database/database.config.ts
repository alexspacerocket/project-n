import type { ConfigService } from '@nestjs/config';
import type { DrizzleModuleFactoryOptions } from '@nestjs/drizzle';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';

export type Database = NodePgDatabase;
export type DatabaseTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type DatabaseExecutor = Database | DatabaseTransaction;

export const drizzleOptions = (config: ConfigService): DrizzleModuleFactoryOptions => {
  const logging = config.get<boolean | string>('DB_LOGGING');

  return {
    drizzle,
    connection: {
      host: config.getOrThrow<string>('DB_HOST'),
      port: Number(config.getOrThrow<number | string>('DB_PORT')),
      user: config.getOrThrow<string>('DB_USERNAME'),
      password: config.getOrThrow<string>('DB_PASSWORD'),
      database: config.getOrThrow<string>('DB_DATABASE'),
    },
    logger: logging === true || logging === 'true',
  };
};

// Drizzle wraps driver errors; walk the cause chain to detect PostgreSQL unique violations (23505).
export const isUniqueViolation = (error: unknown): boolean => {
  for (
    let e = error as { code?: string; cause?: unknown } | undefined;
    e;
    e = e.cause as typeof e
  ) {
    if (e.code === '23505') return true;
  }
  return false;
};
