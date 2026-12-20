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
  REDIS_HOST: string;

  @IsString({ always: true })
  REDIS_PORT: string;

  @IsString({ always: true })
  REDIS_PASSWORD: string;

  @IsString({ always: true })
  KAFKA_CLIENT_ID: string;

  @IsString({ always: true })
  KAFKA_CONSUMER_GROUP_ID: string;

  @IsString({ always: true })
  KAFKA_CLIENT_BROKERS: string;
}
