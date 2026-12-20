import { z } from 'zod';

export const signInSchema = z.object({
  login: z.string().trim().min(1),
  password: z.string().min(1),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export type TokenPairResponse = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};
