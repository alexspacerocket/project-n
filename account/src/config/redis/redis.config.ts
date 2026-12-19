import { kill } from 'node:process';
import type { RedisModuleOptions } from './redis.interface.js';

export const redisOptionsModuleFactory = (): RedisModuleOptions => {
  const options: RedisModuleOptions = {
    config: {
      host: process.env.REDIS_HOST,
      port: Number(process.env.REDIS_PORT ?? 6379),
      password: process.env.REDIS_PASSWORD,
      retryStrategy: () => {
        kill(process.pid, 'SIGTERM');
      },
    },
  };

  return options;
};
