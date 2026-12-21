import { AuthenticationContext } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  type AuthPrincipal,
  BalanceChangedStatus,
  EventNameEnum,
  TransactionStatus,
  TransactionType,
} from '@project-n/shared';
import { KafkaService } from '@project-n/shared/kafka';
import type { TransactionRecord } from '../database/schema.js';
import { TransactionPolicy } from '../security/transaction.policy.js';
import { TransactionRepository } from './transaction.repository.js';
import { TransactionService } from './transaction.service.js';

const caller: AuthPrincipal = { kind: 'user', userId: 'sender-1' };

const makeTx = (overrides: Partial<TransactionRecord> = {}): TransactionRecord => ({
  id: 'tx-1',
  userId: 'sender-1',
  amount: 1000n,
  type: TransactionType.DEPOSIT,
  status: TransactionStatus.IN_PROGRESS,
  transferId: null,
  pairedTransactionId: null,
  createdAt: new Date('2026-12-20T12:00:00.000Z'),
  updatedAt: new Date('2026-12-20T12:00:00.000Z'),
  ...overrides,
});

describe('TransactionService', () => {
  let service: TransactionService;
  let createTransactionMock: ReturnType<typeof vi.fn>;
  let createTransferPairMock: ReturnType<typeof vi.fn>;
  let updateStatusMock: ReturnType<typeof vi.fn>;
  let updateStatusesMock: ReturnType<typeof vi.fn>;
  let findByIdMock: ReturnType<typeof vi.fn>;
  let findAndCountMock: ReturnType<typeof vi.fn>;
  let produceMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    createTransactionMock = vi.fn();
    createTransferPairMock = vi.fn();
    updateStatusMock = vi.fn().mockResolvedValue(undefined);
    updateStatusesMock = vi.fn().mockResolvedValue(undefined);
    findByIdMock = vi.fn();
    findAndCountMock = vi.fn();
    produceMock = vi.fn().mockResolvedValue(undefined);

    const moduleRef = await Test.createTestingModule({
      imports: [AuthorizationModule.forRoot()],
      providers: [
        TransactionService,
        TransactionPolicy,
        {
          provide: AuthenticationContext,
          useValue: { requireUser: () => caller },
        },
        {
          provide: TransactionRepository,
          useValue: {
            createTransaction: createTransactionMock,
            createTransferPair: createTransferPairMock,
            updateStatus: updateStatusMock,
            updateStatuses: updateStatusesMock,
            findById: findByIdMock,
            findAndCount: findAndCountMock,
          },
        },
        {
          provide: KafkaService,
          useValue: {
            produce: produceMock,
          },
        },
      ],
    }).compile();

    service = moduleRef.get(TransactionService);
  });

  it('creates a single DEPOSIT transaction with bigint amount and emits TransactionSaved', async () => {
    createTransactionMock.mockResolvedValue(makeTx({ id: 'tx-1' }));

    await service.create({
      userId: 'sender-1',
      amount: '1000',
      transactionType: TransactionType.DEPOSIT,
    });

    expect(createTransactionMock).toHaveBeenCalledWith({
      userId: 'sender-1',
      amount: 1000n,
      type: TransactionType.DEPOSIT,
    });
    expect(produceMock).toHaveBeenCalledWith({
      eventName: EventNameEnum.TransactionSaved,
      data: {
        userId: 'sender-1',
        amount: '1000',
        transactionId: 'tx-1',
        transactionType: TransactionType.DEPOSIT,
      },
    });
  });

  it('denies creating a transaction for another user', async () => {
    await expect(
      service.create({
        userId: 'other-user',
        amount: '1000',
        transactionType: TransactionType.DEPOSIT,
      }),
    ).rejects.toMatchObject({ reason: 'forbidden', ability: 'createFor' });

    expect(createTransactionMock).not.toHaveBeenCalled();
    expect(produceMock).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when creating TRANSFER without recipient', async () => {
    await expect(
      service.create({
        userId: 'sender-1',
        amount: '500',
        transactionType: TransactionType.TRANSFER,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(createTransferPairMock).not.toHaveBeenCalled();
    expect(produceMock).not.toHaveBeenCalled();
  });

  it('saves TRANSFER pair atomically and emits ONLY Stage 1 (WITHDRAWAL)', async () => {
    const debit = makeTx({
      id: 'tx-debit',
      userId: 'sender-1',
      amount: -500n,
      type: TransactionType.TRANSFER,
      transferId: 'tr-1',
      pairedTransactionId: 'tx-credit',
    });
    const credit = makeTx({
      id: 'tx-credit',
      userId: 'recipient-2',
      amount: 500n,
      type: TransactionType.TRANSFER,
      transferId: 'tr-1',
      pairedTransactionId: 'tx-debit',
    });
    createTransferPairMock.mockResolvedValue({ debit, credit });

    await service.create({
      userId: 'sender-1',
      recipient: 'recipient-2',
      amount: '500',
      transactionType: TransactionType.TRANSFER,
    });

    expect(createTransferPairMock).toHaveBeenCalledWith({
      senderId: 'sender-1',
      recipientId: 'recipient-2',
      amount: 500n,
    });
    expect(produceMock).toHaveBeenCalledTimes(1);
    expect(produceMock).toHaveBeenCalledWith({
      eventName: EventNameEnum.TransactionSaved,
      data: {
        userId: 'sender-1',
        amount: '500',
        transactionId: 'tx-debit',
        transactionType: TransactionType.WITHDRAWAL,
      },
    });
  });

  it('marks debit COMPLETED and emits Stage 2 (DEPOSIT) when transfer debit succeeds', async () => {
    const debit = makeTx({
      id: 'tx-debit',
      userId: 'sender-1',
      amount: -500n,
      type: TransactionType.TRANSFER,
      transferId: 'tr-1',
      pairedTransactionId: 'tx-credit',
    });
    const credit = makeTx({
      id: 'tx-credit',
      userId: 'recipient-2',
      amount: 500n,
      type: TransactionType.TRANSFER,
      transferId: 'tr-1',
      pairedTransactionId: 'tx-debit',
      status: TransactionStatus.IN_PROGRESS,
    });
    findByIdMock.mockResolvedValueOnce(debit).mockResolvedValueOnce(credit);

    await service.updateStatus({
      transactionId: 'tx-debit',
      status: BalanceChangedStatus.COMPLETED,
    });

    expect(updateStatusMock).toHaveBeenCalledWith('tx-debit', TransactionStatus.COMPLETED);
    expect(produceMock).toHaveBeenCalledWith({
      eventName: EventNameEnum.TransactionSaved,
      data: {
        userId: 'recipient-2',
        amount: '500',
        transactionId: 'tx-credit',
        transactionType: TransactionType.DEPOSIT,
      },
    });
  });

  it('marks BOTH transfer legs FAILED and never credits recipient when debit fails', async () => {
    const debit = makeTx({
      id: 'tx-debit',
      userId: 'sender-1',
      amount: -500n,
      type: TransactionType.TRANSFER,
      transferId: 'tr-1',
      pairedTransactionId: 'tx-credit',
    });
    findByIdMock.mockResolvedValueOnce(debit);

    await service.updateStatus({
      transactionId: 'tx-debit',
      status: BalanceChangedStatus.FAILED,
    });

    expect(updateStatusesMock).toHaveBeenCalledWith(
      ['tx-debit', 'tx-credit'],
      TransactionStatus.FAILED,
    );
    expect(produceMock).not.toHaveBeenCalled();
  });

  it('marks credit COMPLETED when transfer credit leg succeeds', async () => {
    const credit = makeTx({
      id: 'tx-credit',
      userId: 'recipient-2',
      amount: 500n,
      type: TransactionType.TRANSFER,
      transferId: 'tr-1',
      pairedTransactionId: 'tx-debit',
    });
    findByIdMock.mockResolvedValueOnce(credit);

    await service.updateStatus({
      transactionId: 'tx-credit',
      status: BalanceChangedStatus.COMPLETED,
    });

    expect(updateStatusMock).toHaveBeenCalledWith('tx-credit', TransactionStatus.COMPLETED);
    expect(produceMock).not.toHaveBeenCalled();
  });

  it('fails both legs and emits compensating DEPOSIT refund when transfer credit leg fails', async () => {
    const credit = makeTx({
      id: 'tx-credit',
      userId: 'recipient-2',
      amount: 500n,
      type: TransactionType.TRANSFER,
      transferId: 'tr-1',
      pairedTransactionId: 'tx-debit',
    });
    const debit = makeTx({
      id: 'tx-debit',
      userId: 'sender-1',
      amount: -500n,
      type: TransactionType.TRANSFER,
      transferId: 'tr-1',
      pairedTransactionId: 'tx-credit',
      status: TransactionStatus.COMPLETED,
    });
    const refund = makeTx({
      id: 'tx-refund',
      userId: 'sender-1',
      amount: 500n,
      type: TransactionType.DEPOSIT,
      transferId: 'tr-1',
    });
    findByIdMock.mockResolvedValueOnce(credit).mockResolvedValueOnce(debit);
    createTransactionMock.mockResolvedValueOnce(refund);

    await service.updateStatus({
      transactionId: 'tx-credit',
      status: BalanceChangedStatus.FAILED,
    });

    expect(updateStatusesMock).toHaveBeenCalledWith(
      ['tx-credit', 'tx-debit'],
      TransactionStatus.FAILED,
    );
    expect(createTransactionMock).toHaveBeenCalledWith({
      userId: 'sender-1',
      amount: 500n,
      type: TransactionType.DEPOSIT,
      transferId: 'tr-1',
    });
    expect(produceMock).toHaveBeenCalledWith({
      eventName: EventNameEnum.TransactionSaved,
      data: {
        userId: 'sender-1',
        amount: '500',
        transactionId: 'tx-refund',
        transactionType: TransactionType.DEPOSIT,
      },
    });
  });

  it('returns TransactionResponse when caller owns the transaction', async () => {
    const record = makeTx({ amount: 1234n, userId: 'sender-1' });
    findByIdMock.mockResolvedValue(record);

    const result = await service.getTransaction('tx-1');

    expect(result).toEqual({
      id: record.id,
      userId: record.userId,
      amount: '1234',
      type: record.type,
      status: record.status,
      transferId: null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  });

  it('denies reading another user transaction', async () => {
    findByIdMock.mockResolvedValue(makeTx({ userId: 'other-user' }));

    await expect(service.getTransaction('tx-1')).rejects.toMatchObject({
      reason: 'forbidden',
      ability: 'readOwn',
    });
  });

  it('throws NotFoundException when transaction does not exist', async () => {
    findByIdMock.mockResolvedValue(null);

    await expect(service.getTransaction('missing')).rejects.toThrow(NotFoundException);
  });

  it('scopes getTransactions strictly to caller userId', async () => {
    const record = makeTx({ amount: 1000n, userId: 'sender-1' });
    findAndCountMock.mockResolvedValue({ items: [record], total: 1 });

    const result = await service.getTransactions({ userIds: 'other-user' });

    expect(findAndCountMock).toHaveBeenCalledWith({
      ids: undefined,
      userIds: ['sender-1'],
      amounts: undefined,
      type: undefined,
      status: undefined,
      take: undefined,
      skip: undefined,
    });
    expect(result.total).toBe(1);
    expect(result.items[0].amount).toBe('1000');
  });
});
