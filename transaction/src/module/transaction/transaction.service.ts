import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { KafkaService } from '../../config/kafka/kafka.service.js';
import type { CreateTransactionDto } from './dto/create-transaction.dto.js';
import type { GetTransactionsFilterDto } from './dto/get-transactions-filter.dto.js';
import { TransactionDto } from './dto/transaction.dto.js';
import type { TransactionEntity } from './entities/transaction.entity.js';
import { TransactionRepository } from './transaction.repository.js';
import {
  BalanceChangedStatus,
  type EventBalanceChangedData,
  EventNameEnum,
  type EventTransactionSavedData,
  TransactionStatus,
  TransactionType,
} from './transaction.types.js';

@Injectable()
export class TransactionService {
  constructor(
    private readonly transactionRepository: TransactionRepository,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly kafkaService: KafkaService,
  ) {}

  async create(params: CreateTransactionDto): Promise<void> {
    const { userId, amount, transactionType, recipient } = params;

    if (transactionType === TransactionType.TRANSFER) {
      if (!recipient) {
        throw new BadRequestException('Recipient is required for TRANSFER transaction');
      }
      await this.createTransferTransaction(params);
      return;
    }

    const transaction = await this.transactionRepository.createTransaction({
      userId,
      amount,
      type: transactionType,
    });

    const data: EventTransactionSavedData = {
      userId,
      amount,
      transactionId: transaction.id,
      transactionType,
    };
    await this.kafkaService.produce({
      eventName: EventNameEnum.TransactionSaved,
      data,
    });
  }

  async createTransferTransaction(params: CreateTransactionDto): Promise<void> {
    const { userId, amount, transactionType, recipient } = params;
    const queryRunner = this.dataSource.createQueryRunner();
    let transactionWithdrawal: TransactionEntity;
    let transactionDeposit: TransactionEntity;

    await queryRunner.connect();
    await queryRunner.startTransaction('READ COMMITTED');
    try {
      transactionWithdrawal = await this.transactionRepository.createTransaction(
        {
          userId,
          amount: `-${amount}`,
          type: transactionType,
        },
        queryRunner.manager,
      );
      transactionDeposit = await this.transactionRepository.createTransaction(
        {
          userId: recipient,
          amount,
          type: transactionType,
        },
        queryRunner.manager,
      );
      await queryRunner.commitTransaction();
    } catch (error: unknown) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    const dataWithdrawal: EventTransactionSavedData = {
      userId,
      amount,
      transactionId: transactionWithdrawal.id,
      transactionType: TransactionType.WITHDRAWAL,
    };
    await this.kafkaService.produce({
      eventName: EventNameEnum.TransactionSaved,
      data: dataWithdrawal,
    });

    const dataDeposit: EventTransactionSavedData = {
      userId: recipient!,
      amount,
      transactionId: transactionDeposit.id,
      transactionType: TransactionType.DEPOSIT,
    };
    await this.kafkaService.produce({
      eventName: EventNameEnum.TransactionSaved,
      data: dataDeposit,
    });
  }

  async updateStatus(params: EventBalanceChangedData): Promise<void> {
    const { transactionId, status } = params;
    const transactionStatus =
      status === BalanceChangedStatus.FAILED
        ? TransactionStatus.FAILED
        : TransactionStatus.COMPLETED;

    await this.transactionRepository.updateStatus(transactionId, transactionStatus);
  }

  async getTransaction(id: string): Promise<TransactionDto> {
    const transaction = await this.transactionRepository.findById(id);
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    return new TransactionDto(transaction);
  }

  async getTransactions(
    params: GetTransactionsFilterDto,
  ): Promise<{ items: TransactionDto[]; total: number }> {
    const { items, total } = await this.transactionRepository.findAndCount(params);
    return {
      items: items.map((item) => new TransactionDto(item)),
      total,
    };
  }
}
