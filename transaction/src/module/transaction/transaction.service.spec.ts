import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { TransactionDto } from './dto/transaction.dto.js';
import type { TransactionEntity } from './entities/transaction.entity.js';
import { TransactionRepository } from './transaction.repository.js';
import { TransactionService } from './transaction.service.js';
import { TransactionStatus, TransactionType } from './transaction.types.js';

describe('TransactionService', () => {
  let service: TransactionService;
  let createTransactionMock: ReturnType<typeof vi.fn>;
  let findByIdMock: ReturnType<typeof vi.fn>;
  let findAndCountMock: ReturnType<typeof vi.fn>;
  let queryRunner: {
    connect: ReturnType<typeof vi.fn>;
    startTransaction: ReturnType<typeof vi.fn>;
    commitTransaction: ReturnType<typeof vi.fn>;
    rollbackTransaction: ReturnType<typeof vi.fn>;
    release: ReturnType<typeof vi.fn>;
    manager: object;
  };
  let createQueryRunnerMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    createTransactionMock = vi.fn();
    findByIdMock = vi.fn();
    findAndCountMock = vi.fn();
    queryRunner = {
      connect: vi.fn().mockResolvedValue(undefined),
      startTransaction: vi.fn().mockResolvedValue(undefined),
      commitTransaction: vi.fn().mockResolvedValue(undefined),
      rollbackTransaction: vi.fn().mockResolvedValue(undefined),
      release: vi.fn().mockResolvedValue(undefined),
      manager: {},
    };
    createQueryRunnerMock = vi.fn().mockReturnValue(queryRunner);

    const moduleRef = await Test.createTestingModule({
      providers: [
        TransactionService,
        {
          provide: TransactionRepository,
          useValue: {
            createTransaction: createTransactionMock,
            findById: findByIdMock,
            findAndCount: findAndCountMock,
          },
        },
        {
          provide: getDataSourceToken(),
          useValue: {
            createQueryRunner: createQueryRunnerMock,
          },
        },
      ],
    }).compile();

    service = moduleRef.get(TransactionService);
  });

  it('creates a single DEPOSIT transaction without starting a DB transaction', async () => {
    await service.create({
      userId: 'user-1',
      amount: '1000',
      transactionType: TransactionType.DEPOSIT,
    });

    expect(createQueryRunnerMock).not.toHaveBeenCalled();
    expect(createTransactionMock).toHaveBeenCalledWith({
      userId: 'user-1',
      amount: '1000',
      type: TransactionType.DEPOSIT,
    });
  });

  it('throws BadRequestException when creating TRANSFER without recipient', async () => {
    await expect(
      service.create({
        userId: 'user-1',
        amount: '500',
        transactionType: TransactionType.TRANSFER,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(createQueryRunnerMock).not.toHaveBeenCalled();
    expect(createTransactionMock).not.toHaveBeenCalled();
  });

  it('creates debit and credit entries inside a READ COMMITTED transaction on TRANSFER', async () => {
    await service.create({
      userId: 'sender-1',
      recipient: 'recipient-2',
      amount: '500',
      transactionType: TransactionType.TRANSFER,
    });

    expect(queryRunner.connect).toHaveBeenCalledTimes(1);
    expect(queryRunner.startTransaction).toHaveBeenCalledWith('READ COMMITTED');
    expect(createTransactionMock).toHaveBeenNthCalledWith(
      1,
      {
        userId: 'sender-1',
        amount: '-500',
        type: TransactionType.TRANSFER,
      },
      queryRunner.manager,
    );
    expect(createTransactionMock).toHaveBeenNthCalledWith(
      2,
      {
        userId: 'recipient-2',
        amount: '500',
        type: TransactionType.TRANSFER,
      },
      queryRunner.manager,
    );
    expect(queryRunner.commitTransaction).toHaveBeenCalledTimes(1);
    expect(queryRunner.rollbackTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });

  it('rolls back and releases the query runner if the second transfer insert fails', async () => {
    const dbError = new Error('insert failed');
    createTransactionMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(dbError);

    await expect(
      service.createTransferTransaction({
        userId: 'sender-1',
        recipient: 'recipient-2',
        amount: '500',
        transactionType: TransactionType.TRANSFER,
      }),
    ).rejects.toThrow(dbError);

    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });

  it('returns TransactionDto when transaction is found', async () => {
    const entity: TransactionEntity = {
      id: 'tx-1',
      userId: 'user-1',
      amount: '1000',
      type: TransactionType.DEPOSIT,
      status: TransactionStatus.IN_PROGRESS,
      createdAt: new Date('2026-12-20T12:00:00.000Z'),
      updatedAt: new Date('2026-12-20T12:00:00.000Z'),
    };
    findByIdMock.mockResolvedValue(entity);

    const result = await service.getTransaction('tx-1');

    expect(result).toBeInstanceOf(TransactionDto);
    expect(result).toEqual(entity);
  });

  it('throws NotFoundException when transaction does not exist', async () => {
    findByIdMock.mockResolvedValue(null);

    await expect(service.getTransaction('missing')).rejects.toThrow(NotFoundException);
  });

  it('returns mapped items and total from getTransactions', async () => {
    const entity: TransactionEntity = {
      id: 'tx-1',
      userId: 'user-1',
      amount: '1000',
      type: TransactionType.DEPOSIT,
      status: TransactionStatus.IN_PROGRESS,
      createdAt: new Date('2026-12-20T12:00:00.000Z'),
      updatedAt: new Date('2026-12-20T12:00:00.000Z'),
    };
    findAndCountMock.mockResolvedValue({ items: [entity], total: 1 });

    const result = await service.getTransactions({ userIds: ['user-1'] });

    expect(result.total).toBe(1);
    expect(result.items[0]).toBeInstanceOf(TransactionDto);
    expect(result.items[0]).toEqual(entity);
  });
});
