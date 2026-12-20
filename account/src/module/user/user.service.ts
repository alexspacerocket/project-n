import * as crypto from 'node:crypto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon from 'argon2';
import type { Cache } from 'cache-manager';
import { KafkaService } from '../../config/kafka/kafka.service.js';
import type { ChangeBalanceDto } from './dto/change-balance.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import GetUserFilterDto from './dto/get-users-filter.dto.js';
import { SignInDto } from './dto/sign-in.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserDto } from './dto/user.dto.js';
import { UserRepository } from './user.repository.js';
import {
  BalanceChangedStatus,
  type EventBalanceChangedData,
  EventNameEnum,
  type EventTransactionSavedData,
  TransactionType,
} from './user.types.js';

@Injectable()
export class UserService {
  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly userRepository: UserRepository,
    private readonly kafkaService: KafkaService,
  ) {}

  async create(user: CreateUserDto): Promise<void> {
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
      passwordHash: hash,
      passwordSalt: salt.toString('hex'),
      ...user,
    });
  }

  async changeBalance(params: ChangeBalanceDto): Promise<void> {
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

  async verification({ login, password }: SignInDto): Promise<boolean> {
    const user = await this.userRepository.findByLogin(login);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return argon.verify(user.passwordHash, password);
  }

  async findAll(getUserFilterDto: GetUserFilterDto): Promise<{
    items: UserDto[];
    total: number;
  }> {
    const { items: users, total } = await this.userRepository.findAndCount(getUserFilterDto);
    const dtos = users.map((user) => new UserDto(user));
    return { items: dtos, total };
  }

  findOne(id: string) {
    return this.userRepository.findById(id);
  }

  update(id: string, updateUserDto: UpdateUserDto) {
    return this.userRepository.updateUser({ userId: id, ...updateUserDto });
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
