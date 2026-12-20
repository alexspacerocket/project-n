import { Environment, environmentSchema } from '@project-n/shared';
import { z } from 'zod';

export const transactionEnvSchema = z.object({
  NODE_ENV: environmentSchema.default(Environment.Local),
  SERVICE_NAME: z.string().min(1),
  HTTP_HOST: z.string().min(1),
  HTTP_PORT: z.coerce.number().int().positive(),
  HTTP_PREFIX: z.string().min(1),
  HTTP_VERSION: z.string().min(1),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive(),
  DB_DATABASE: z.string().min(1),
  DB_USERNAME: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_LOGGING: z.stringbool().default(false),
  KAFKA_CLIENT_ID: z.string().min(1),
  KAFKA_CONSUMER_GROUP_ID: z.string().min(1),
  KAFKA_CLIENT_BROKERS: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
});

export type TransactionEnv = z.infer<typeof transactionEnvSchema>;
