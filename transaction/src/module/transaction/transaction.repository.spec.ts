import { TransactionStatus, TransactionType } from '@project-n/shared';
import type { Database } from '../database/database.config.js';
import type { TransactionRecord } from '../database/schema.js';
import { TransactionRepository } from './transaction.repository.js';

const sampleTx: TransactionRecord = {
  id: 'tx-1',
  userId: 'user-1',
  amount: 1000n,
  type: TransactionType.DEPOSIT,
  status: TransactionStatus.IN_PROGRESS,
  transferId: null,
  pairedTransactionId: null,
  createdAt: new Date('2026-12-20T12:00:00.000Z'),
  updatedAt: new Date('2026-12-20T12:00:00.000Z'),
};

describe('TransactionRepository (Drizzle)', () => {
  it('createTransferPair inserts linked debit and credit rows in a single DB transaction', async () => {
    const returningMock = vi.fn().mockImplementation(async () => {
      const inserted = valuesMock.mock.calls[0][0] as TransactionRecord[];
      return inserted;
    });
    const valuesMock = vi.fn().mockReturnValue({ returning: returningMock });
    const insertMock = vi.fn().mockReturnValue({ values: valuesMock });
    const tx = { insert: insertMock };
    const transactionMock = vi.fn((cb: (t: typeof tx) => unknown) => cb(tx));

    const repo = new TransactionRepository({ transaction: transactionMock } as unknown as Database);

    const { debit, credit } = await repo.createTransferPair({
      senderId: 'sender-1',
      recipientId: 'recipient-2',
      amount: 500n,
    });

    expect(transactionMock).toHaveBeenCalledTimes(1);
    expect(debit.userId).toBe('sender-1');
    expect(debit.amount).toBe(-500n);
    expect(credit.userId).toBe('recipient-2');
    expect(credit.amount).toBe(500n);
    expect(debit.transferId).toBeTruthy();
    expect(debit.transferId).toBe(credit.transferId);
    expect(debit.pairedTransactionId).toBe(credit.id);
    expect(credit.pairedTransactionId).toBe(debit.id);
  });

  it('findAndCount returns items and total from parallel queries', async () => {
    const limitMock = vi.fn().mockReturnThis();
    const offsetMock = vi.fn().mockReturnThis();
    const listQuery = Object.assign(Promise.resolve([sampleTx]), {
      limit: limitMock,
      offset: offsetMock,
    });
    const countQuery = {
      where: vi.fn().mockResolvedValue([{ total: 1 }]),
    };
    const selectMock = vi
      .fn()
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({ $dynamic: () => listQuery }),
        }),
      })
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue(countQuery),
      });

    const repo = new TransactionRepository({ select: selectMock } as unknown as Database);

    const result = await repo.findAndCount({
      userIds: ['user-1'],
      amounts: ['1000'],
      type: TransactionType.DEPOSIT,
      status: TransactionStatus.IN_PROGRESS,
      take: 10,
      skip: 5,
    });

    expect(limitMock).toHaveBeenCalledWith(10);
    expect(offsetMock).toHaveBeenCalledWith(5);
    expect(result).toEqual({ items: [sampleTx], total: 1 });
  });

  it('updateStatus and updateStatuses update transaction rows', async () => {
    const whereMock = vi.fn().mockResolvedValue(undefined);
    const setMock = vi.fn().mockReturnValue({ where: whereMock });
    const updateMock = vi.fn().mockReturnValue({ set: setMock });
    const repo = new TransactionRepository({ update: updateMock } as unknown as Database);

    await repo.updateStatus('tx-1', TransactionStatus.COMPLETED);
    expect(updateMock).toHaveBeenCalledTimes(1);

    await repo.updateStatuses([], TransactionStatus.FAILED);
    expect(updateMock).toHaveBeenCalledTimes(1);

    await repo.updateStatuses(['tx-1', 'tx-2'], TransactionStatus.FAILED);
    expect(updateMock).toHaveBeenCalledTimes(2);
  });
});
