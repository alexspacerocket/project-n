import { IsEnum, IsString } from 'class-validator';
import { Environment } from './types/configurations.enums.js';

export class ApplicationConfig {
  @IsEnum(Environment, { always: true })
  NODE_ENV: Environment;

  @IsString({ always: true })
  SERVICE_NAME: string;

  @IsString({ always: true })
  HTTP_HOST: string;

  @IsString({ always: true })
  HTTP_PORT: string;

  @IsString({ always: true })
  HTTP_PREFIX: string;

  @IsString({ always: true })
  HTTP_VERSION: string;

  @IsString({ always: true })
  ACCOUNT_URL: string;

  @IsString({ always: true })
  JWT_ALG: string;

  @IsString({ always: true })
  JWT_ACCESS_SECRET: string;

  @IsString({ always: true })
  JWT_ACCESS_EXP: string;

  @IsString({ always: true })
  JWT_REFRESH_SECRET: string;

  @IsString({ always: true })
  JWT_REFRESH_EXP: string;

  @IsString({ always: true })
  REDIS_HOST: string;

  @IsString({ always: true })
  REDIS_PORT: string;

  @IsString({ always: true })
  REDIS_PASSWORD: string;
}
