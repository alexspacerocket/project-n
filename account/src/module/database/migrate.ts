import 'dotenv/config';
import path from 'node:path';
import { createAppLogger } from '@project-n/shared';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

const logger = createAppLogger('DatabaseMigrate');

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function runMigrations(): Promise<void> {
  const host = requireEnv('DB_HOST');
  const port = Number(process.env.DB_PORT ?? '5432');
  const user = requireEnv('DB_USERNAME');
  const password = requireEnv('DB_PASSWORD');
  const database = requireEnv('DB_DATABASE');

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Invalid DB_PORT value: ${process.env.DB_PORT}`);
  }

  const migrationsFolder = path.resolve(import.meta.dirname, '../../../drizzle');
  const pool = new Pool({ host, port, user, password, database });

  logger.log('Starting database migrations', { database, migrationsFolder });

  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder });
    logger.log('Database migrations completed', { database });
  } finally {
    await pool.end();
  }
}

runMigrations().catch((error: unknown) => {
  logger.error('Database migration failed', {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exitCode = 1;
});
