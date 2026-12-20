import { Environment, environmentSchema } from '@project-n/shared';
import { z } from 'zod';

export const accountEnvSchema = z.object({
  NODE_ENV: environmentSchema.default(Environment.Local),
  SERVICE_NAME: z.string().min(1),
  HTTP_HOST: z.string().min(1),
  HTTP_PORT: z.coerce.number().int().positive(),
  HTTP_PREFIX: z.string().min(1),
  HTTP_VERSION: z.string().min(1),
  DB_TYPE: z.literal('postgres'),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive(),
  DB_DATABASE: z.string().min(1),
  DB_USERNAME: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_LOGGING: z.stringbool().default(false),
  DB_ENTITIES: z.string().default('dist/**/*.entity.js'),
  DB_MIGRATIONS: z.string().default('dist/module/database/migrations/*.js'),
  DB_MIGRATIONS_RUN: z.stringbool().default(false),
  DB_MIGRATIONS_TABLE_NAME: z.string().default('database_migrations'),
  REDIS_HOST: z.string().min(1),
  REDIS_PORT: z.coerce.number().int().positive(),
  REDIS_PASSWORD: z.string().min(1),
  KAFKA_CLIENT_ID: z.string().min(1),
  KAFKA_CONSUMER_GROUP_ID: z.string().min(1),
  KAFKA_CLIENT_BROKERS: z.string().min(1),
});

export type AccountEnv = z.infer<typeof accountEnvSchema>;
