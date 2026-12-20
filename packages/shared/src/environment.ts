import { z } from 'zod';

export enum Environment {
  Local = 'local',
  Development = 'development',
  Test = 'test',
  Preprod = 'preprod',
  Production = 'production',
}

export const environmentSchema = z.enum(Environment);
