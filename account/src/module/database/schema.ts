import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'user',
  {
    userId: uuid('user_id').defaultRandom().primaryKey(),
    phone: varchar('phone', { length: 20 }).notNull(),
    login: varchar('login', { length: 20 }).notNull(),
    firstName: varchar('first_name').notNull(),
    lastName: varchar('last_name').notNull(),
    passwordHash: varchar('password_hash').notNull(),
    passwordSalt: varchar('password_salt').notNull(),
    balance: bigint('balance', { mode: 'bigint' }).notNull().default(0n),
    isDeleted: boolean('is_deleted').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('user_login_active_uidx')
      .on(t.login)
      .where(sql`${t.isDeleted} = false`),
    uniqueIndex('user_phone_active_uidx')
      .on(t.phone)
      .where(sql`${t.isDeleted} = false`),
    index('user_login_phone_idx').on(t.login, t.phone),
  ],
);

export const processedTransactions = pgTable('processed_transactions', {
  transactionId: uuid('transaction_id').primaryKey(),
  status: varchar('status', { length: 20 }).notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }).notNull().defaultNow(),
});

export type UserRecord = typeof users.$inferSelect;
export type NewUserRecord = typeof users.$inferInsert;
export type ProcessedTransactionRecord = typeof processedTransactions.$inferSelect;
