import { z } from 'zod';

// JSON-Schema-safe query array schema (works cleanly with @nestjs/swagger + Zod 4)
export const stringOrArrayQuerySchema = z.union([z.string(), z.array(z.string())]).optional();

export const toStringArray = (value?: string | string[]): string[] | undefined => {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value : [value];
};
