import { TransactionStatus, TransactionType } from '@project-n/shared';
import { bigint, index, pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const transactionTypeEnum = pgEnum('transaction_type_enum', [
  TransactionType.WITHDRAWAL,
  TransactionType.DEPOSIT,
  TransactionType.TRANSFER,
]);

export const transactionStatusEnum = pgEnum('transaction_status_enum', [
  TransactionStatus.IN_PROGRESS,
  TransactionStatus.COMPLETED,
  TransactionStatus.FAILED,
]);

export const transactions = pgTable(
  'transaction',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: varchar('user_id').notNull(),
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    type: transactionTypeEnum('type').notNull(),
    status: transactionStatusEnum('status').notNull().default(TransactionStatus.IN_PROGRESS),
    transferId: uuid('transfer_id'),
    pairedTransactionId: uuid('paired_transaction_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('transaction_user_created_idx').on(t.userId, t.createdAt),
    index('transaction_transfer_id_idx').on(t.transferId),
  ],
);

export type TransactionRecord = typeof transactions.$inferSelect;
export type NewTransactionRecord = typeof transactions.$inferInsert;
