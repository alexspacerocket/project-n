import { z } from 'zod';

export const signInSchema = z.object({
  login: z.string().trim().min(1),
  password: z.string().min(1),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const refreshJwtSchema = z.object({
  refresh: z.string().min(1),
});
export type RefreshJwtInput = z.infer<typeof refreshJwtSchema>;

export type JwtTokens = {
  access: string;
  refresh: string;
};
