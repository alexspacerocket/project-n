import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { BalanceChangedStatus, TransactionType } from '@project-n/shared';
import { and, count, eq, gte, inArray, sql } from 'drizzle-orm';
import {
  type Database,
  type DatabaseExecutor,
  isUniqueViolation,
} from '../database/database.config.js';
import {
  type NewUserRecord,
  processedTransactions,
  type UserRecord,
  users,
} from '../database/schema.js';
import type {
  AtomicBalanceChangeParams,
  AtomicBalanceResult,
  ProcessSagaTransactionParams,
  SearchUserParams,
} from './user.types.js';

@Injectable()
export class UserRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async createUser(data: NewUserRecord): Promise<UserRecord> {
    try {
      const [created] = await this.db.insert(users).values(data).returning();
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('User already exist');
      }
      throw error;
    }
  }

  async findById(userId: string): Promise<UserRecord | null> {
    const [user] = await this.db.select().from(users).where(eq(users.userId, userId)).limit(1);
    return user ?? null;
  }

  async findByLogin(login: string): Promise<UserRecord | null> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.login, login), eq(users.isDeleted, false)))
      .limit(1);
    return user ?? null;
  }

  async findAndCount(params: SearchUserParams): Promise<{ items: UserRecord[]; total: number }> {
    const conditions = [eq(users.isDeleted, false)];

    if (params.userIds?.length) {
      conditions.push(inArray(users.userId, params.userIds));
    }
    if (params.phones?.length) {
      conditions.push(inArray(users.phone, params.phones));
    }
    if (params.login) {
      conditions.push(eq(users.login, params.login));
    }

    const whereClause = and(...conditions);

    const listQuery = this.db.select().from(users).where(whereClause).$dynamic();
    if (params.take !== undefined) {
      listQuery.limit(params.take);
    }
    if (params.skip !== undefined) {
      listQuery.offset(params.skip);
    }

    const [items, [{ total }]] = await Promise.all([
      listQuery,
      this.db.select({ total: count() }).from(users).where(whereClause),
    ]);

    return { items, total };
  }

  async updateUser(
    userId: string,
    data: Partial<Pick<UserRecord, 'login' | 'phone' | 'firstName' | 'lastName'>>,
  ): Promise<void> {
    try {
      await this.db
        .update(users)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(users.userId, userId), eq(users.isDeleted, false)));
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('User already exist');
      }
      throw error;
    }
  }

  async deleteUser(userId: string): Promise<void> {
    await this.db
      .update(users)
      .set({ isDeleted: true, updatedAt: new Date() })
      .where(eq(users.userId, userId));
  }

  async applyBalanceChange(
    params: AtomicBalanceChangeParams,
    executor: DatabaseExecutor = this.db,
  ): Promise<AtomicBalanceResult> {
    if (params.transactionType === TransactionType.DEPOSIT) {
      const [updated] = await executor
        .update(users)
        .set({
          balance: sql`${users.balance} + ${params.delta}`,
          updatedAt: new Date(),
        })
        .where(and(eq(users.userId, params.userId), eq(users.isDeleted, false)))
        .returning({ balance: users.balance });

      return updated ? { ok: true, balance: updated.balance } : { ok: false, reason: 'NOT_FOUND' };
    }

    const [updated] = await executor
      .update(users)
      .set({
        balance: sql`${users.balance} - ${params.delta}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(users.userId, params.userId),
          eq(users.isDeleted, false),
          gte(users.balance, params.delta),
        ),
      )
      .returning({ balance: users.balance });

    if (updated) {
      return { ok: true, balance: updated.balance };
    }

    const [active] = await executor
      .select({ userId: users.userId })
      .from(users)
      .where(and(eq(users.userId, params.userId), eq(users.isDeleted, false)))
      .limit(1);

    return { ok: false, reason: active ? 'INSUFFICIENT_FUNDS' : 'NOT_FOUND' };
  }

  async processSagaTransaction(
    params: ProcessSagaTransactionParams,
  ): Promise<BalanceChangedStatus> {
    return this.db.transaction(async (tx) => {
      const [claimed] = await tx
        .insert(processedTransactions)
        .values({ transactionId: params.transactionId, status: 'PENDING' })
        .onConflictDoNothing({ target: processedTransactions.transactionId })
        .returning();

      if (!claimed) {
        const [existing] = await tx
          .select({ status: processedTransactions.status })
          .from(processedTransactions)
          .where(eq(processedTransactions.transactionId, params.transactionId))
          .limit(1);

        return existing?.status === BalanceChangedStatus.COMPLETED
          ? BalanceChangedStatus.COMPLETED
          : BalanceChangedStatus.FAILED;
      }

      const result = await this.applyBalanceChange(
        {
          userId: params.userId,
          delta: params.delta,
          transactionType: params.transactionType,
        },
        tx,
      );

      const finalStatus = result.ok
        ? BalanceChangedStatus.COMPLETED
        : BalanceChangedStatus.FAILED;

      await tx
        .update(processedTransactions)
        .set({ status: finalStatus })
        .where(eq(processedTransactions.transactionId, params.transactionId));

      return finalStatus;
    });
  }
}
