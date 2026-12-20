import * as crypto from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { type TransactionStatus, TransactionType } from '@project-n/shared';
import { and, count, eq, inArray, type SQL } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../database/database.config.js';
import {
  type NewTransactionRecord,
  type TransactionRecord,
  transactions,
} from '../database/schema.js';
import type { FindTransactionParams } from './transaction.types.js';

@Injectable()
export class TransactionRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async createTransaction(
    data: NewTransactionRecord,
    executor: DatabaseExecutor = this.db,
  ): Promise<TransactionRecord> {
    const [created] = await executor.insert(transactions).values(data).returning();
    return created;
  }

  async createTransferPair(params: {
    senderId: string;
    recipientId: string;
    amount: bigint;
  }): Promise<{ debit: TransactionRecord; credit: TransactionRecord }> {
    return this.db.transaction(async (tx) => {
      const transferId = crypto.randomUUID();
      const debitId = crypto.randomUUID();
      const creditId = crypto.randomUUID();

      const [debit, credit] = await tx
        .insert(transactions)
        .values([
          {
            id: debitId,
            userId: params.senderId,
            amount: -params.amount,
            type: TransactionType.TRANSFER,
            transferId,
            pairedTransactionId: creditId,
          },
          {
            id: creditId,
            userId: params.recipientId,
            amount: params.amount,
            type: TransactionType.TRANSFER,
            transferId,
            pairedTransactionId: debitId,
          },
        ])
        .returning();

      return { debit, credit };
    });
  }

  async updateStatus(
    id: string,
    status: TransactionStatus,
    executor: DatabaseExecutor = this.db,
  ): Promise<void> {
    await executor
      .update(transactions)
      .set({ status, updatedAt: new Date() })
      .where(eq(transactions.id, id));
  }

  async updateStatuses(ids: string[], status: TransactionStatus): Promise<void> {
    if (!ids.length) return;
    await this.db
      .update(transactions)
      .set({ status, updatedAt: new Date() })
      .where(inArray(transactions.id, ids));
  }

  async findById(id: string): Promise<TransactionRecord | null> {
    const [tx] = await this.db
      .select()
      .from(transactions)
      .where(eq(transactions.id, id))
      .limit(1);
    return tx ?? null;
  }

  async findAndCount(
    params: FindTransactionParams,
  ): Promise<{ items: TransactionRecord[]; total: number }> {
    const conditions: SQL[] = [];

    if (params.userIds?.length) {
      conditions.push(inArray(transactions.userId, params.userIds));
    }
    if (params.ids?.length) {
      conditions.push(inArray(transactions.id, params.ids));
    }
    if (params.amounts?.length) {
      const bigintAmounts = params.amounts
        .filter((v) => /^-?\d+$/.test(v))
        .map((v) => BigInt(v));
      if (bigintAmounts.length) {
        conditions.push(inArray(transactions.amount, bigintAmounts));
      }
    }
    if (params.type) {
      conditions.push(eq(transactions.type, params.type));
    }
    if (params.status) {
      conditions.push(eq(transactions.status, params.status));
    }

    const whereClause = conditions.length ? and(...conditions) : undefined;

    const listQuery = this.db.select().from(transactions).where(whereClause).$dynamic();
    if (params.take !== undefined) {
      listQuery.limit(params.take);
    }
    if (params.skip !== undefined) {
      listQuery.offset(params.skip);
    }

    const [items, [{ total }]] = await Promise.all([
      listQuery,
      this.db.select({ total: count() }).from(transactions).where(whereClause),
    ]);

    return { items, total };
  }
}
