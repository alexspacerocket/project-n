import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  BalanceChangedStatus,
  type EventBalanceChangedData,
  EventNameEnum,
  type EventTransactionSavedData,
  KafkaService,
  toStringArray,
  TransactionStatus,
  TransactionType,
} from '@project-n/shared';
import { DataSource } from 'typeorm';
import type { TransactionEntity } from './entities/transaction.entity.js';
import { TransactionRepository } from './transaction.repository.js';
import {
  type CreateTransactionInput,
  type GetTransactionsFilterInput,
  toTransactionResponse,
  type TransactionResponse,
} from './transaction.schemas.js';

@Injectable()
export class TransactionService {
  constructor(
    private readonly transactionRepository: TransactionRepository,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly kafkaService: KafkaService,
  ) {}

  async create(params: CreateTransactionInput): Promise<void> {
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

  async createTransferTransaction(params: CreateTransactionInput): Promise<void> {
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

  async getTransaction(id: string): Promise<TransactionResponse> {
    const transaction = await this.transactionRepository.findById(id);
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    return toTransactionResponse(transaction);
  }

  async getTransactions(
    params: GetTransactionsFilterInput,
  ): Promise<{ items: TransactionResponse[]; total: number }> {
    const { items, total } = await this.transactionRepository.findAndCount({
      ids: toStringArray(params.ids),
      userIds: toStringArray(params.userIds),
      amounts: toStringArray(params.amounts),
      type: params.type,
      status: params.status,
      take: params.take,
      skip: params.skip,
    });
    return {
      items: items.map(toTransactionResponse),
      total,
    };
  }
}
