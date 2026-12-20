import * as crypto from 'node:crypto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon from 'argon2';
import { KafkaService } from '../../config/kafka/kafka.service.js';
import type { UserEntity } from './entities/user.entity.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';
import { BalanceChangedStatus, EventNameEnum, TransactionType } from './user.types.js';

describe('UserService', () => {
  let service: UserService;
  let cacheManager: { del: ReturnType<typeof vi.fn> };
  let kafkaService: { produce: ReturnType<typeof vi.fn> };
  let userRepository: {
    findByLogin: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    deleteUser: ReturnType<typeof vi.fn>;
    changeBalance: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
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
      changeBalance: vi.fn().mockResolvedValue(undefined),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: CACHE_MANAGER,
          useValue: cacheManager,
        },
        {
          provide: UserRepository,
          useValue: userRepository,
        },
        {
          provide: KafkaService,
          useValue: kafkaService,
        },
      ],
    }).compile();

    service = moduleRef.get(UserService);
  });

  it('returns true when password matches stored hash', async () => {
    const password = 'secretPassword123';
    const salt = crypto.randomBytes(32);
    const passwordHash = await argon.hash(password, { salt });
    const user: UserEntity = {
      userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
      phone: '9001001234',
      login: 'petr_sidorov',
      firstName: 'Петр',
      lastName: 'Сидоров',
      passwordHash,
      passwordSalt: salt.toString('hex'),
      balance: '0',
      isDeleted: false,
    };
    userRepository.findByLogin.mockResolvedValue(user);

    const result = await service.verification({
      login: user.login,
      password,
    });

    expect(userRepository.findByLogin).toHaveBeenCalledWith(user.login);
    expect(result).toBe(true);
  });

  it('returns false when password does not match stored hash', async () => {
    const salt = crypto.randomBytes(32);
    const passwordHash = await argon.hash('secretPassword123', { salt });
    const user: UserEntity = {
      userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
      phone: '9001001234',
      login: 'petr_sidorov',
      firstName: 'Петр',
      lastName: 'Сидоров',
      passwordHash,
      passwordSalt: salt.toString('hex'),
      balance: '0',
      isDeleted: false,
    };
    userRepository.findByLogin.mockResolvedValue(user);

    const result = await service.verification({
      login: user.login,
      password: 'wrongPassword',
    });

    expect(userRepository.findByLogin).toHaveBeenCalledWith(user.login);
    expect(result).toBe(false);
  });

  it('throws NotFoundException when user does not exist', async () => {
    userRepository.findByLogin.mockResolvedValue(null);

    await expect(
      service.verification({
        login: 'missing_user',
        password: 'secretPassword123',
      }),
    ).rejects.toThrow(new NotFoundException('User not found'));
  });

  it('remove deletes login from Redis before deleting user from database', async () => {
    const user: UserEntity = {
      userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
      phone: '9001001234',
      login: 'petr_sidorov',
      firstName: 'Петр',
      lastName: 'Сидоров',
      passwordHash: 'hash',
      passwordSalt: 'salt',
      balance: '0',
      isDeleted: false,
    };
    userRepository.findById.mockResolvedValue(user);

    await service.remove(user.userId);

    expect(userRepository.findById).toHaveBeenCalledWith(user.userId);
    expect(cacheManager.del).toHaveBeenCalledWith(user.login);
    expect(userRepository.deleteUser).toHaveBeenCalledWith(user.userId);
    expect(cacheManager.del.mock.invocationCallOrder[0]).toBeLessThan(
      userRepository.deleteUser.mock.invocationCallOrder[0],
    );
  });

  it('remove throws NotFoundException without touching Redis or database when user is missing', async () => {
    userRepository.findById.mockResolvedValue(null);

    await expect(service.remove('missing-id')).rejects.toThrow(
      new NotFoundException('User not found'),
    );

    expect(cacheManager.del).not.toHaveBeenCalled();
    expect(userRepository.deleteUser).not.toHaveBeenCalled();
  });

  describe('changeBalance', () => {
    const activeUser: UserEntity = {
      userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
      phone: '9001001234',
      login: 'petr_sidorov',
      firstName: 'Петр',
      lastName: 'Сидоров',
      passwordHash: 'hash',
      passwordSalt: 'salt',
      balance: '1000',
      isDeleted: false,
    };

    it('adds amount using exact integer arithmetic on DEPOSIT', async () => {
      userRepository.findById.mockResolvedValue(activeUser);

      await service.changeBalance({
        userId: activeUser.userId,
        amount: '500',
        transactionType: TransactionType.DEPOSIT,
      });

      expect(userRepository.changeBalance).toHaveBeenCalledWith({
        userId: activeUser.userId,
        balance: '1500',
      });
    });

    it('subtracts amount on WITHDRAWAL when funds are sufficient', async () => {
      userRepository.findById.mockResolvedValue(activeUser);

      await service.changeBalance({
        userId: activeUser.userId,
        amount: '400',
        transactionType: TransactionType.WITHDRAWAL,
      });

      expect(userRepository.changeBalance).toHaveBeenCalledWith({
        userId: activeUser.userId,
        balance: '600',
      });
    });

    it('throws ConflictException when WITHDRAWAL exceeds balance', async () => {
      userRepository.findById.mockResolvedValue(activeUser);

      await expect(
        service.changeBalance({
          userId: activeUser.userId,
          amount: '1001',
          transactionType: TransactionType.WITHDRAWAL,
        }),
      ).rejects.toThrow(new ConflictException('Insufficient funds'));

      expect(userRepository.changeBalance).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for missing or soft-deleted user', async () => {
      userRepository.findById.mockResolvedValueOnce(null);
      await expect(
        service.changeBalance({
          userId: 'missing-id',
          amount: '100',
          transactionType: TransactionType.DEPOSIT,
        }),
      ).rejects.toThrow(new NotFoundException('User not found'));

      userRepository.findById.mockResolvedValueOnce({ ...activeUser, isDeleted: true });
      await expect(
        service.changeBalance({
          userId: activeUser.userId,
          amount: '100',
          transactionType: TransactionType.DEPOSIT,
        }),
      ).rejects.toThrow(new NotFoundException('User not found'));

      expect(userRepository.changeBalance).not.toHaveBeenCalled();
    });

    it.each(['0', '-10', 'abc'])('throws BadRequestException for invalid amount %s', async (amount) => {
      await expect(
        service.changeBalance({
          userId: activeUser.userId,
          amount,
          transactionType: TransactionType.DEPOSIT,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(userRepository.findById).not.toHaveBeenCalled();
      expect(userRepository.changeBalance).not.toHaveBeenCalled();
    });
  });

  describe('handleTransactionSaved', () => {
    const activeUser: UserEntity = {
      userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
      phone: '9001001234',
      login: 'petr_sidorov',
      firstName: 'Петр',
      lastName: 'Сидоров',
      passwordHash: 'hash',
      passwordSalt: 'salt',
      balance: '1000',
      isDeleted: false,
    };

    it('emits BalanceChanged COMPLETED when balance update succeeds', async () => {
      userRepository.findById.mockResolvedValue(activeUser);

      await service.handleTransactionSaved({
        transactionId: 'tx-1',
        userId: activeUser.userId,
        amount: '500',
        transactionType: TransactionType.DEPOSIT,
      });

      expect(userRepository.changeBalance).toHaveBeenCalledWith({
        userId: activeUser.userId,
        balance: '1500',
      });
      expect(kafkaService.produce).toHaveBeenCalledWith({
        eventName: EventNameEnum.BalanceChanged,
        data: {
          transactionId: 'tx-1',
          status: BalanceChangedStatus.COMPLETED,
        },
      });
    });

    it('emits BalanceChanged FAILED when balance update fails', async () => {
      userRepository.findById.mockResolvedValue(activeUser);

      await service.handleTransactionSaved({
        transactionId: 'tx-2',
        userId: activeUser.userId,
        amount: '5000',
        transactionType: TransactionType.WITHDRAWAL,
      });

      expect(userRepository.changeBalance).not.toHaveBeenCalled();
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
