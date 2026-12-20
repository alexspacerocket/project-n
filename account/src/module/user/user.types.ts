import type { AccountTransactionType } from '@project-n/shared';

export type SearchUserParams = {
  userIds?: string[];
  phones?: string[];
  login?: string;
  take?: number;
  skip?: number;
};

export type AtomicBalanceChangeParams = {
  userId: string;
  delta: bigint;
  transactionType: AccountTransactionType;
};

export type AtomicBalanceResult =
  | { ok: true; balance: bigint }
  | { ok: false; reason: 'NOT_FOUND' | 'INSUFFICIENT_FUNDS' };

export type ProcessSagaTransactionParams = AtomicBalanceChangeParams & {
  transactionId: string;
};
