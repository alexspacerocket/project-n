import { Environment, environmentSchema } from '@project-n/shared';
import { z } from 'zod';

export const authEnvSchema = z.object({
  NODE_ENV: environmentSchema.default(Environment.Local),
  SERVICE_NAME: z.string().min(1),
  HTTP_HOST: z.string().min(1),
  HTTP_PORT: z.coerce.number().int().positive(),
  HTTP_PREFIX: z.string().min(1),
  HTTP_VERSION: z.string().min(1),
  ACCOUNT_URL: z.url(),
  INTERNAL_API_KEY: z.string().min(32),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_EXP: z.string().min(1).default('15m'),
  JWT_REFRESH_EXP: z.string().min(1).default('7d'),
  REDIS_HOST: z.string().min(1),
  REDIS_PORT: z.coerce.number().int().positive(),
  REDIS_PASSWORD: z.string().min(1),
  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
});

export type AuthEnv = z.infer<typeof authEnvSchema>;
