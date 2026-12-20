import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { CreateTransactionDto } from './dto/create-transaction.dto.js';
import type { GetTransactionsFilterDto } from './dto/get-transactions-filter.dto.js';
import { TransactionDto } from './dto/transaction.dto.js';
import { TransactionRepository } from './transaction.repository.js';
import { TransactionType } from './transaction.types.js';

@Injectable()
export class TransactionService {
  constructor(
    private readonly transactionRepository: TransactionRepository,
    @InjectDataSource() private readonly dataSource: DataSource,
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

    await this.transactionRepository.createTransaction({
      userId,
      amount,
      type: transactionType,
    });
  }

  async createTransferTransaction(params: CreateTransactionDto): Promise<void> {
    const { userId, amount, transactionType, recipient } = params;
    const queryRunner = this.dataSource.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction('READ COMMITTED');
    try {
      await this.transactionRepository.createTransaction(
        {
          userId,
          amount: `-${amount}`,
          type: transactionType,
        },
        queryRunner.manager,
      );
      await this.transactionRepository.createTransaction(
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
