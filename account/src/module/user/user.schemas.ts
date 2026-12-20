import { stringOrArrayQuerySchema, TransactionType } from '@project-n/shared';
import { z } from 'zod';
import type { UserRecord } from '../database/schema.js';

export const userIdParamSchema = z.uuid();

export const createUserSchema = z.object({
  login: z.string().trim().min(1).max(20),
  password: z.string().min(6),
  phone: z.string().trim().min(1).max(20),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = createUserSchema
  .omit({ password: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const getUsersFilterSchema = z.object({
  userIds: stringOrArrayQuerySchema,
  phones: stringOrArrayQuerySchema,
  login: z.string().trim().min(1).optional(),
  take: z.coerce.number().int().min(1).max(100).optional(),
  skip: z.coerce.number().int().min(0).optional(),
});
export type GetUsersFilterInput = z.infer<typeof getUsersFilterSchema>;

export const signInSchema = z.object({
  login: z.string().trim().min(1),
  password: z.string().min(1),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const changeBalanceSchema = z.object({
  userId: z.uuid(),
  amount: z
    .string()
    .regex(/^\d+$/, 'Amount must be a positive integer string')
    .refine((v) => BigInt(v) > 0n, 'Amount must be greater than 0'),
  transactionType: z.enum([TransactionType.DEPOSIT, TransactionType.WITHDRAWAL]),
});
export type ChangeBalanceInput = z.infer<typeof changeBalanceSchema>;

export type UserResponse = {
  userId: string;
  phone: string;
  login: string;
  firstName: string;
  lastName: string;
  balance: string;
};

export const toUserResponse = (entity: UserRecord): UserResponse => ({
  userId: entity.userId,
  phone: entity.phone,
  login: entity.login,
  firstName: entity.firstName,
  lastName: entity.lastName,
  balance: entity.balance.toString(),
});
