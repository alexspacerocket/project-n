import {
  stringOrArrayQuerySchema,
  TransactionStatus,
  TransactionType,
} from '@project-n/shared';
import { z } from 'zod';
import type { TransactionRecord } from '../database/schema.js';

export const transactionIdParamSchema = z.uuid();

export const createTransactionSchema = z
  .object({
    userId: z.string().trim().min(1),
    amount: z
      .string()
      .regex(/^\d+$/, 'Amount must be a positive integer string')
      .refine((v) => BigInt(v) > 0n, 'Amount must be greater than 0'),
    transactionType: z.enum(TransactionType),
    recipient: z.string().trim().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.transactionType === TransactionType.TRANSFER && !data.recipient) {
      ctx.addIssue({
        code: 'custom',
        path: ['recipient'],
        message: 'Recipient is required for TRANSFER transaction',
      });
    }
  });
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

export const getTransactionsFilterSchema = z.object({
  ids: stringOrArrayQuerySchema,
  userIds: stringOrArrayQuerySchema,
  amounts: stringOrArrayQuerySchema,
  type: z.enum(TransactionType).optional(),
  status: z.enum(TransactionStatus).optional(),
  take: z.coerce.number().int().min(1).max(100).optional(),
  skip: z.coerce.number().int().min(0).optional(),
});
export type GetTransactionsFilterInput = z.infer<typeof getTransactionsFilterSchema>;

export type TransactionResponse = {
  id: string;
  userId: string;
  amount: string;
  type: TransactionType;
  status: TransactionStatus;
  transferId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export const toTransactionResponse = (entity: TransactionRecord): TransactionResponse => ({
  id: entity.id,
  userId: entity.userId,
  amount: entity.amount.toString(),
  type: entity.type,
  status: entity.status,
  transferId: entity.transferId,
  createdAt: entity.createdAt,
  updatedAt: entity.updatedAt,
});
