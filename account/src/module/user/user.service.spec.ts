import { PasswordHasher } from '@nestjs/authentication';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BalanceChangedStatus, EventNameEnum, TransactionType } from '@project-n/shared';
import { KafkaService } from '@project-n/shared/kafka';
import type { UserRecord } from '../database/schema.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

const makeUser = (overrides: Partial<UserRecord> = {}): UserRecord => ({
  userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
  phone: '9001001234',
  login: 'petr_sidorov',
  firstName: 'Петр',
  lastName: 'Сидоров',
  passwordHash: 'hash',
  passwordSalt: '',
  balance: 1000n,
  isDeleted: false,
  createdAt: new Date('2026-12-20T12:00:00.000Z'),
  updatedAt: new Date('2026-12-20T12:00:00.000Z'),
  ...overrides,
});

describe('UserService', () => {
  let service: UserService;
  let passwordHasher: PasswordHasher;
  let cacheManager: { del: ReturnType<typeof vi.fn> };
  let kafkaService: { produce: ReturnType<typeof vi.fn> };
  let userRepository: {
    findByLogin: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    deleteUser: ReturnType<typeof vi.fn>;
    applyBalanceChange: ReturnType<typeof vi.fn>;
    processSagaTransaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    passwordHasher = new PasswordHasher({ logN: 10 });
    cacheManager = {
      del: vi.fn().mockResolvedValue(true),
    };
    kafkaService = {
      produce: vi.fn().mockResolvedValue(undefined),
    };
    userRepository = {
      findByLogin: vi.fn(),
      findById: vi.fn(),
      deleteUser: vi.fn().mockResolvedValue(undefined),
      applyBalanceChange: vi.fn(),
      processSagaTransaction: vi.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: CACHE_MANAGER, useValue: cacheManager },
        { provide: UserRepository, useValue: userRepository },
        { provide: KafkaService, useValue: kafkaService },
        { provide: PasswordHasher, useValue: passwordHasher },
      ],
    }).compile();

    service = moduleRef.get(UserService);
  });

  it('returns true when password matches stored hash', async () => {
    const password = 'secretPassword123';
    const passwordHash = await passwordHasher.hash(password);
    const user = makeUser({ passwordHash });
    userRepository.findByLogin.mockResolvedValue(user);

    const result = await service.verification({ login: user.login, password });

    expect(userRepository.findByLogin).toHaveBeenCalledWith(user.login);
    expect(result).toBe(true);
  });

  it('returns false when password does not match stored hash', async () => {
    const passwordHash = await passwordHasher.hash('secretPassword123');
    const user = makeUser({ passwordHash });
    userRepository.findByLogin.mockResolvedValue(user);

    const result = await service.verification({ login: user.login, password: 'wrongPassword' });

    expect(result).toBe(false);
  });

  it('returns false timing-safely when user does not exist on verification', async () => {
    const verifySpy = vi.spyOn(passwordHasher, 'verify');
    userRepository.findByLogin.mockResolvedValue(null);

    const result = await service.verification({
      login: 'missing_user',
      password: 'secretPassword123',
    });

    expect(verifySpy).toHaveBeenCalledWith('secretPassword123', undefined);
    expect(result).toBe(false);
  });

  it('findOne returns sanitized UserResponse with string balance and no secrets', async () => {
    const user = makeUser({ balance: 2500n });
    userRepository.findById.mockResolvedValue(user);

    const result = await service.findOne(user.userId);

    expect(result).toEqual({
      userId: user.userId,
      phone: user.phone,
      login: user.login,
      firstName: user.firstName,
      lastName: user.lastName,
      balance: '2500',
    });
    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('passwordSalt');
  });

  it('findOne throws NotFoundException when user is missing', async () => {
    userRepository.findById.mockResolvedValue(null);

    await expect(service.findOne('missing-id')).rejects.toThrow(
      new NotFoundException('User not found'),
    );
  });

  it('remove deletes login from Redis before soft-deleting user in database', async () => {
    const user = makeUser();
    userRepository.findById.mockResolvedValue(user);

    await service.remove(user.userId);

    expect(cacheManager.del).toHaveBeenCalledWith(user.login);
    expect(userRepository.deleteUser).toHaveBeenCalledWith(user.userId);
    expect(cacheManager.del.mock.invocationCallOrder[0]).toBeLessThan(
      userRepository.deleteUser.mock.invocationCallOrder[0],
    );
  });

  describe('changeBalance', () => {
    it('delegates atomic DEPOSIT change to repository', async () => {
      userRepository.applyBalanceChange.mockResolvedValue({ ok: true, balance: 1500n });

      await service.changeBalance({
        userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
        amount: '500',
        transactionType: TransactionType.DEPOSIT,
      });

      expect(userRepository.applyBalanceChange).toHaveBeenCalledWith({
        userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
        delta: 500n,
        transactionType: TransactionType.DEPOSIT,
      });
    });

    it('throws ConflictException on INSUFFICIENT_FUNDS', async () => {
      userRepository.applyBalanceChange.mockResolvedValue({
        ok: false,
        reason: 'INSUFFICIENT_FUNDS',
      });

      await expect(
        service.changeBalance({
          userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
          amount: '5000',
          transactionType: TransactionType.WITHDRAWAL,
        }),
      ).rejects.toThrow(new ConflictException('Insufficient funds'));
    });

    it('throws NotFoundException on NOT_FOUND', async () => {
      userRepository.applyBalanceChange.mockResolvedValue({ ok: false, reason: 'NOT_FOUND' });

      await expect(
        service.changeBalance({
          userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
          amount: '100',
          transactionType: TransactionType.DEPOSIT,
        }),
      ).rejects.toThrow(new NotFoundException('User not found'));
    });

    it.each(['0', '-10', 'abc'])(
      'throws BadRequestException for invalid amount %s',
      async (amount) => {
        await expect(
          service.changeBalance({
            userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
            amount,
            transactionType: TransactionType.DEPOSIT,
          }),
        ).rejects.toThrow(BadRequestException);

        expect(userRepository.applyBalanceChange).not.toHaveBeenCalled();
      },
    );
  });

  describe('handleTransactionSaved', () => {
    it('processes transaction idempotently and emits resulting BalanceChanged status', async () => {
      userRepository.processSagaTransaction.mockResolvedValue(BalanceChangedStatus.COMPLETED);

      await service.handleTransactionSaved({
        transactionId: 'tx-1',
        userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
        amount: '500',
        transactionType: TransactionType.DEPOSIT,
      });

      expect(userRepository.processSagaTransaction).toHaveBeenCalledWith({
        transactionId: 'tx-1',
        userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
        delta: 500n,
        transactionType: TransactionType.DEPOSIT,
      });
      expect(kafkaService.produce).toHaveBeenCalledWith({
        eventName: EventNameEnum.BalanceChanged,
        data: {
          transactionId: 'tx-1',
          status: BalanceChangedStatus.COMPLETED,
        },
      });
    });

    it('emits BalanceChanged FAILED when processSagaTransaction throws', async () => {
      userRepository.processSagaTransaction.mockRejectedValue(new Error('db down'));

      await service.handleTransactionSaved({
        transactionId: 'tx-2',
        userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
        amount: '500',
        transactionType: TransactionType.WITHDRAWAL,
      });

      expect(kafkaService.produce).toHaveBeenCalledWith({
        eventName: EventNameEnum.BalanceChanged,
        data: {
          transactionId: 'tx-2',
          status: BalanceChangedStatus.FAILED,
        },
      });
    });
  });
});
