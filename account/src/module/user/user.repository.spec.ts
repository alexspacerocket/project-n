import { ConflictException } from '@nestjs/common';
import { BalanceChangedStatus, TransactionType } from '@project-n/shared';
import type { Database } from '../database/database.config.js';
import type { UserRecord } from '../database/schema.js';
import { UserRepository } from './user.repository.js';

const sampleUser: UserRecord = {
  userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
  phone: '9001001234',
  login: 'petr_sidorov',
  firstName: 'Петр',
  lastName: 'Сидоров',
  passwordHash: 'hash',
  passwordSalt: 'salt',
  balance: 1000n,
  isDeleted: false,
  createdAt: new Date('2026-12-20T12:00:00.000Z'),
  updatedAt: new Date('2026-12-20T12:00:00.000Z'),
};

describe('UserRepository (Drizzle)', () => {
  it('createUser maps PostgreSQL unique violation (23505) to ConflictException', async () => {
    const returningMock = vi.fn().mockRejectedValue({ cause: { code: '23505' } });
    const valuesMock = vi.fn().mockReturnValue({ returning: returningMock });
    const insertMock = vi.fn().mockReturnValue({ values: valuesMock });
    const repo = new UserRepository({ insert: insertMock } as unknown as Database);

    await expect(
      repo.createUser({
        phone: sampleUser.phone,
        login: sampleUser.login,
        firstName: sampleUser.firstName,
        lastName: sampleUser.lastName,
        passwordHash: sampleUser.passwordHash,
        passwordSalt: sampleUser.passwordSalt,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('applyBalanceChange returns ok with updated balance on DEPOSIT', async () => {
    const returningMock = vi.fn().mockResolvedValue([{ balance: 1500n }]);
    const whereMock = vi.fn().mockReturnValue({ returning: returningMock });
    const setMock = vi.fn().mockReturnValue({ where: whereMock });
    const updateMock = vi.fn().mockReturnValue({ set: setMock });
    const repo = new UserRepository({ update: updateMock } as unknown as Database);

    const result = await repo.applyBalanceChange({
      userId: sampleUser.userId,
      delta: 500n,
      transactionType: TransactionType.DEPOSIT,
    });

    expect(result).toEqual({ ok: true, balance: 1500n });
  });

  it('applyBalanceChange returns INSUFFICIENT_FUNDS when conditional WITHDRAWAL matches no row but user is active', async () => {
    const returningMock = vi.fn().mockResolvedValue([]);
    const updateWhereMock = vi.fn().mockReturnValue({ returning: returningMock });
    const setMock = vi.fn().mockReturnValue({ where: updateWhereMock });
    const updateMock = vi.fn().mockReturnValue({ set: setMock });

    const limitMock = vi.fn().mockResolvedValue([{ userId: sampleUser.userId }]);
    const selectWhereMock = vi.fn().mockReturnValue({ limit: limitMock });
    const fromMock = vi.fn().mockReturnValue({ where: selectWhereMock });
    const selectMock = vi.fn().mockReturnValue({ from: fromMock });

    const repo = new UserRepository({
      update: updateMock,
      select: selectMock,
    } as unknown as Database);

    const result = await repo.applyBalanceChange({
      userId: sampleUser.userId,
      delta: 5000n,
      transactionType: TransactionType.WITHDRAWAL,
    });

    expect(result).toEqual({ ok: false, reason: 'INSUFFICIENT_FUNDS' });
  });

  it('applyBalanceChange returns NOT_FOUND when conditional WITHDRAWAL finds no active user', async () => {
    const returningMock = vi.fn().mockResolvedValue([]);
    const updateWhereMock = vi.fn().mockReturnValue({ returning: returningMock });
    const setMock = vi.fn().mockReturnValue({ where: updateWhereMock });
    const updateMock = vi.fn().mockReturnValue({ set: setMock });

    const limitMock = vi.fn().mockResolvedValue([]);
    const selectWhereMock = vi.fn().mockReturnValue({ limit: limitMock });
    const fromMock = vi.fn().mockReturnValue({ where: selectWhereMock });
    const selectMock = vi.fn().mockReturnValue({ from: fromMock });

    const repo = new UserRepository({
      update: updateMock,
      select: selectMock,
    } as unknown as Database);

    const result = await repo.applyBalanceChange({
      userId: 'missing-id',
      delta: 100n,
      transactionType: TransactionType.WITHDRAWAL,
    });

    expect(result).toEqual({ ok: false, reason: 'NOT_FOUND' });
  });

  it('processSagaTransaction returns existing status without applying balance change on duplicate transactionId', async () => {
    const onConflictReturningMock = vi.fn().mockResolvedValue([]);
    const onConflictMock = vi.fn().mockReturnValue({ returning: onConflictReturningMock });
    const valuesMock = vi.fn().mockReturnValue({ onConflictDoNothing: onConflictMock });
    const insertMock = vi.fn().mockReturnValue({ values: valuesMock });

    const limitMock = vi.fn().mockResolvedValue([{ status: BalanceChangedStatus.COMPLETED }]);
    const selectWhereMock = vi.fn().mockReturnValue({ limit: limitMock });
    const fromMock = vi.fn().mockReturnValue({ where: selectWhereMock });
    const selectMock = vi.fn().mockReturnValue({ from: fromMock });
    const updateMock = vi.fn();

    const tx = { insert: insertMock, select: selectMock, update: updateMock };
    const transactionMock = vi.fn((cb: (t: typeof tx) => unknown) => cb(tx));
    const repo = new UserRepository({ transaction: transactionMock } as unknown as Database);

    const status = await repo.processSagaTransaction({
      transactionId: 'tx-dup',
      userId: sampleUser.userId,
      delta: 500n,
      transactionType: TransactionType.DEPOSIT,
    });

    expect(status).toBe(BalanceChangedStatus.COMPLETED);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('processSagaTransaction applies balance and records COMPLETED status on first delivery', async () => {
    const onConflictReturningMock = vi
      .fn()
      .mockResolvedValue([{ transactionId: 'tx-new', status: 'PENDING' }]);
    const onConflictMock = vi.fn().mockReturnValue({ returning: onConflictReturningMock });
    const valuesMock = vi.fn().mockReturnValue({ onConflictDoNothing: onConflictMock });
    const insertMock = vi.fn().mockReturnValue({ values: valuesMock });

    const balanceReturningMock = vi.fn().mockResolvedValue([{ balance: 1500n }]);
    const balanceWhereMock = vi.fn().mockReturnValue({ returning: balanceReturningMock });
    const processedWhereMock = vi.fn().mockResolvedValue(undefined);
    const updateMock = vi
      .fn()
      .mockReturnValueOnce({ set: vi.fn().mockReturnValue({ where: balanceWhereMock }) })
      .mockReturnValueOnce({ set: vi.fn().mockReturnValue({ where: processedWhereMock }) });

    const tx = { insert: insertMock, update: updateMock };
    const transactionMock = vi.fn((cb: (t: typeof tx) => unknown) => cb(tx));
    const repo = new UserRepository({ transaction: transactionMock } as unknown as Database);

    const status = await repo.processSagaTransaction({
      transactionId: 'tx-new',
      userId: sampleUser.userId,
      delta: 500n,
      transactionType: TransactionType.DEPOSIT,
    });

    expect(status).toBe(BalanceChangedStatus.COMPLETED);
    expect(updateMock).toHaveBeenCalledTimes(2);
  });
});
