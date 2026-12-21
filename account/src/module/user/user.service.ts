import { PasswordHasher } from '@nestjs/authentication';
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
  toStringArray,
} from '@project-n/shared';
import { KafkaService } from '@project-n/shared/kafka';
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
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async create(user: CreateUserInput): Promise<void> {
    const hash = await this.passwordHasher.hash(user.password);

    await this.userRepository.createUser({
      phone: user.phone,
      login: user.login,
      firstName: user.firstName,
      lastName: user.lastName,
      passwordHash: hash,
      passwordSalt: '',
    });
  }

  async changeBalance(params: ChangeBalanceInput): Promise<void> {
    const { userId, amount, transactionType } = params;

    if (!/^\d+$/.test(amount) || BigInt(amount) <= 0n) {
      throw new BadRequestException('Amount must be a positive integer string');
    }

    const result = await this.userRepository.applyBalanceChange({
      userId,
      delta: BigInt(amount),
      transactionType,
    });

    if (!result.ok) {
      if (result.reason === 'NOT_FOUND') {
        throw new NotFoundException('User not found');
      }
      throw new ConflictException('Insufficient funds');
    }
  }

  async handleTransactionSaved(params: EventTransactionSavedData): Promise<void> {
    const { transactionId, userId, amount, transactionType } = params;

    if (!/^\d+$/.test(amount) || BigInt(amount) <= 0n) {
      await this.kafkaService.produce<EventBalanceChangedData>({
        eventName: EventNameEnum.BalanceChanged,
        data: { transactionId, status: BalanceChangedStatus.FAILED },
      });
      return;
    }

    let status: BalanceChangedStatus;
    try {
      status = await this.userRepository.processSagaTransaction({
        transactionId,
        userId,
        delta: BigInt(amount),
        transactionType,
      });
    } catch {
      status = BalanceChangedStatus.FAILED;
    }

    await this.kafkaService.produce<EventBalanceChangedData>({
      eventName: EventNameEnum.BalanceChanged,
      data: { transactionId, status },
    });
  }

  async verification({ login, password }: SignInInput): Promise<boolean> {
    const user = await this.userRepository.findByLogin(login);
    // Always run verify() (dummy hash when user is null) to avoid login-enumeration timing leaks.
    const valid = await this.passwordHasher.verify(password, user?.passwordHash);
    return Boolean(valid && user);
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
    return this.userRepository.updateUser(id, data);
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
