import { TransactionStatus, TransactionType, type AuthPrincipal } from '@project-n/shared';
import type { TransactionRecord } from '../database/schema.js';
import { TransactionPolicy } from './transaction.policy.js';

describe('TransactionPolicy', () => {
  const policy = new TransactionPolicy();
  const userA: AuthPrincipal = { kind: 'user', userId: 'user-a' };
  const txOfA: TransactionRecord = {
    id: 'tx-1',
    userId: 'user-a',
    amount: 100n,
    type: TransactionType.DEPOSIT,
    status: TransactionStatus.COMPLETED,
    transferId: null,
    pairedTransactionId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it('allows authenticated users to create and list their own transactions', () => {
    expect(policy.create(userA)).toBe(true);
    expect(policy.create(null)).toBe(false);
    expect(policy.listOwn(userA)).toBe(true);
    expect(policy.listOwn(null)).toBe(false);
  });

  it('enforces ownership on createFor and readOwn', () => {
    expect(policy.createFor(userA, 'user-a')).toBe(true);
    expect(policy.createFor(userA, 'user-b')).toBe(false);
    expect(policy.readOwn(userA, txOfA)).toBe(true);
    expect(policy.readOwn({ kind: 'user', userId: 'user-b' }, txOfA)).toBe(false);
  });
});
