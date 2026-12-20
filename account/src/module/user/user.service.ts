import * as crypto from 'node:crypto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BalanceChangedStatus,
  type EventBalanceChangedData,
  EventNameEnum,
  type EventTransactionSavedData,
  KafkaService,
  toStringArray,
  TransactionType,
} from '@project-n/shared';
import * as argon from 'argon2';
import type { Cache } from 'cache-manager';
import { UserRepository } from './user.repository.js';
import {
  type ChangeBalanceInput,
  type CreateUserInput,
  type GetUsersFilterInput,
  type SignInInput,
  toUserResponse,
  type UpdateUserInput,
  type UserResponse,
} from './user.schemas.js';

@Injectable()
export class UserService {
  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly userRepository: UserRepository,
    private readonly kafkaService: KafkaService,
  ) {}

  async create(user: CreateUserInput): Promise<void> {
    const userExist = await this.userRepository.checkExistUser({
      phone: user.phone,
      login: user.login,
    });

    if (userExist) {
      throw new ConflictException('User already exist');
    }

    const salt = crypto.randomBytes(32);
    const hash = await argon.hash(user.password, { salt });

    await this.userRepository.createUser({
      phone: user.phone,
      login: user.login,
      firstName: user.firstName,
      lastName: user.lastName,
      passwordHash: hash,
      passwordSalt: salt.toString('hex'),
    });
  }

  async changeBalance(params: ChangeBalanceInput): Promise<void> {
    const { userId, amount, transactionType } = params;

    if (!/^\d+$/.test(amount) || BigInt(amount) <= 0n) {
      throw new BadRequestException('Amount must be a positive integer string');
    }

    const user = await this.userRepository.findById(userId);
    if (!user || user.isDeleted) {
      throw new NotFoundException('User not found');
    }

    const currentBalance = BigInt(user.balance);
    const delta = BigInt(amount);
    let newBalance: bigint;

    if (transactionType === TransactionType.DEPOSIT) {
      newBalance = currentBalance + delta;
    } else if (transactionType === TransactionType.WITHDRAWAL) {
      newBalance = currentBalance - delta;
      if (newBalance < 0n) {
        throw new ConflictException('Insufficient funds');
      }
    } else {
      throw new BadRequestException('Unsupported transaction type');
    }

    await this.userRepository.changeBalance({
      userId,
      balance: newBalance.toString(),
    });
  }

  async handleTransactionSaved(params: EventTransactionSavedData): Promise<void> {
    const { transactionId, userId, amount, transactionType } = params;
    try {
      await this.changeBalance({ userId, amount, transactionType });
      const data: EventBalanceChangedData = {
        transactionId,
        status: BalanceChangedStatus.COMPLETED,
      };
      await this.kafkaService.produce({
        eventName: EventNameEnum.BalanceChanged,
        data,
      });
    } catch {
      const data: EventBalanceChangedData = {
        transactionId,
        status: BalanceChangedStatus.FAILED,
      };
      await this.kafkaService.produce({
        eventName: EventNameEnum.BalanceChanged,
        data,
      });
    }
  }

  async verification({ login, password }: SignInInput): Promise<boolean> {
    const user = await this.userRepository.findByLogin(login);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return argon.verify(user.passwordHash, password);
  }

  async findAll(filter: GetUsersFilterInput): Promise<{
    items: UserResponse[];
    total: number;
  }> {
    const { items: users, total } = await this.userRepository.findAndCount({
      userIds: toStringArray(filter.userIds),
      phones: toStringArray(filter.phones),
      login: filter.login,
      take: filter.take,
      skip: filter.skip,
    });
    return { items: users.map(toUserResponse), total };
  }

  async findOne(id: string): Promise<UserResponse> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return toUserResponse(user);
  }

  update(id: string, data: UpdateUserInput) {
    return this.userRepository.updateUser({ userId: id, ...data });
  }

  async remove(id: string): Promise<void> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.cacheManager.del(user.login);
    await this.userRepository.deleteUser(id);
  }
}
