import type { EntityManager, Repository } from 'typeorm';
import { TransactionEntity } from './entities/transaction.entity.js';
import { TransactionRepository } from './transaction.repository.js';
import { TransactionStatus, TransactionType } from './transaction.types.js';

describe('TransactionRepository', () => {
  let andWhereMock: ReturnType<typeof vi.fn>;
  let takeMock: ReturnType<typeof vi.fn>;
  let skipMock: ReturnType<typeof vi.fn>;
  let saveMock: ReturnType<typeof vi.fn>;
  let updateMock: ReturnType<typeof vi.fn>;
  let ormRepository: Repository<TransactionEntity>;
  let transactionRepository: TransactionRepository;

  beforeEach(() => {
    andWhereMock = vi.fn().mockReturnThis();
    takeMock = vi.fn().mockReturnThis();
    skipMock = vi.fn().mockReturnThis();
    saveMock = vi.fn();
    updateMock = vi.fn().mockResolvedValue(undefined);

    const queryBuilder = {
      andWhere: andWhereMock,
      take: takeMock,
      skip: skipMock,
    };

    ormRepository = {
      createQueryBuilder: vi.fn().mockReturnValue(queryBuilder),
      save: saveMock,
      update: updateMock,
    } as unknown as Repository<TransactionEntity>;

    transactionRepository = new TransactionRepository(ormRepository);
  });

  describe('qb', () => {
    it('adds all filter conditions and pagination when provided', () => {
      transactionRepository.qb({
        userIds: ['user-1'],
        ids: ['tx-1'],
        amounts: ['1000'],
        type: TransactionType.DEPOSIT,
        status: TransactionStatus.IN_PROGRESS,
        take: 10,
        skip: 5,
      });

      expect(andWhereMock).toHaveBeenCalledWith('transaction.userId in (:...userIds)', {
        userIds: ['user-1'],
      });
      expect(andWhereMock).toHaveBeenCalledWith('transaction.id in (:...ids)', {
        ids: ['tx-1'],
      });
      expect(andWhereMock).toHaveBeenCalledWith('transaction.amount in (:...amounts)', {
        amounts: ['1000'],
      });
      expect(andWhereMock).toHaveBeenCalledWith('transaction.type = :type', {
        type: TransactionType.DEPOSIT,
      });
      expect(andWhereMock).toHaveBeenCalledWith('transaction.status = :status', {
        status: TransactionStatus.IN_PROGRESS,
      });
      expect(takeMock).toHaveBeenCalledWith(10);
      expect(skipMock).toHaveBeenCalledWith(5);
    });

    it('does not add conditions or pagination when params are empty', () => {
      transactionRepository.qb({});

      expect(andWhereMock).not.toHaveBeenCalled();
      expect(takeMock).not.toHaveBeenCalled();
      expect(skipMock).not.toHaveBeenCalled();
    });
  });

  describe('createTransaction', () => {
    it('saves via the injected repository when no EntityManager is provided', async () => {
      const entity = { userId: 'user-1', amount: '500', type: TransactionType.DEPOSIT };
      saveMock.mockResolvedValue({ id: 'tx-1', ...entity });

      const result = await transactionRepository.createTransaction(entity);

      expect(saveMock).toHaveBeenCalledWith(entity);
      expect(result).toEqual({ id: 'tx-1', ...entity });
    });

    it('saves via manager.getRepository when an EntityManager is provided', async () => {
      const entity = { userId: 'user-1', amount: '-500', type: TransactionType.TRANSFER };
      const txSaveMock = vi.fn().mockResolvedValue({ id: 'tx-2', ...entity });
      const getRepositoryMock = vi.fn().mockReturnValue({ save: txSaveMock });
      const manager = { getRepository: getRepositoryMock } as unknown as EntityManager;

      const result = await transactionRepository.createTransaction(entity, manager);

      expect(getRepositoryMock).toHaveBeenCalledWith(TransactionEntity);
      expect(txSaveMock).toHaveBeenCalledWith(entity);
      expect(saveMock).not.toHaveBeenCalled();
      expect(result).toEqual({ id: 'tx-2', ...entity });
    });
  });

  it('updateStatus updates only the status field for the given transaction id', async () => {
    await transactionRepository.updateStatus('tx-1', TransactionStatus.COMPLETED);

    expect(updateMock).toHaveBeenCalledWith(
      { id: 'tx-1' },
      { status: TransactionStatus.COMPLETED },
    );
  });
});
