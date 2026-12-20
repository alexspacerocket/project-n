import { Test } from '@nestjs/testing';
import { TransactionStatus, TransactionType } from '@project-n/shared';
import { TransactionController } from './transaction.controller.js';
import { TransactionService } from './transaction.service.js';

describe('TransactionController', () => {
  let controller: TransactionController;
  let createMock: ReturnType<typeof vi.fn>;
  let getTransactionMock: ReturnType<typeof vi.fn>;
  let getTransactionsMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    createMock = vi.fn().mockResolvedValue(undefined);
    getTransactionMock = vi.fn();
    getTransactionsMock = vi.fn();

    const moduleRef = await Test.createTestingModule({
      controllers: [TransactionController],
      providers: [
        {
          provide: TransactionService,
          useValue: {
            create: createMock,
            getTransaction: getTransactionMock,
            getTransactions: getTransactionsMock,
          },
        },
      ],
    }).compile();

    controller = moduleRef.get(TransactionController);
  });

  it('delegates create to TransactionService', async () => {
    const dto = {
      userId: 'user-1',
      amount: '1000',
      transactionType: TransactionType.DEPOSIT,
    };

    await controller.create(dto);

    expect(createMock).toHaveBeenCalledWith(dto);
  });

  it('delegates getTransactions to TransactionService', async () => {
    const query = { userIds: ['user-1'], take: 10, skip: 0 };
    const expected = { items: [], total: 0 };
    getTransactionsMock.mockResolvedValue(expected);

    const result = await controller.getTransactions(query);

    expect(getTransactionsMock).toHaveBeenCalledWith(query);
    expect(result).toBe(expected);
  });

  it('delegates getOne to TransactionService', async () => {
    const expected = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      userId: 'user-1',
      amount: '1000',
      type: TransactionType.DEPOSIT,
      status: TransactionStatus.IN_PROGRESS,
      transferId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    getTransactionMock.mockResolvedValue(expected);

    const result = await controller.getOne(expected.id);

    expect(getTransactionMock).toHaveBeenCalledWith(expected.id);
    expect(result).toBe(expected);
  });
});
