import { AuthenticationContext } from '@nestjs/authentication';
import { AuthorizationService } from '@nestjs/authorization';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  BalanceChangedStatus,
  type EventBalanceChangedData,
  EventNameEnum,
  type EventTransactionSavedData,
  toStringArray,
  TransactionStatus,
  TransactionType,
} from '@project-n/shared';
import { KafkaService } from '@project-n/shared/kafka';
import { TransactionPolicy } from '../security/transaction.policy.js';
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
    private readonly kafkaService: KafkaService,
    private readonly authContext: AuthenticationContext,
    private readonly authorization: AuthorizationService,
  ) {}

  async create(params: CreateTransactionInput): Promise<void> {
    const principal = this.authContext.requireUser();
    await this.authorization.authorize(TransactionPolicy, 'createFor', principal, params.userId);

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
      amount: BigInt(amount),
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
    const { userId, amount, recipient } = params;

    const { debit } = await this.transactionRepository.createTransferPair({
      senderId: userId,
      recipientId: recipient!,
      amount: BigInt(amount),
    });

    // Sequential Saga: emit ONLY Stage 1 (debit sender).
    // Stage 2 (credit recipient) is emitted only after debit succeeds in account.
    await this.kafkaService.produce<EventTransactionSavedData>({
      eventName: EventNameEnum.TransactionSaved,
      data: {
        userId,
        amount,
        transactionId: debit.id,
        transactionType: TransactionType.WITHDRAWAL,
      },
    });
  }

  async updateStatus(params: EventBalanceChangedData): Promise<void> {
    const { transactionId, status } = params;
    const tx = await this.transactionRepository.findById(transactionId);
    if (!tx) {
      return;
    }

    const isSuccess = status === BalanceChangedStatus.COMPLETED;

    // Regular DEPOSIT / WITHDRAWAL (or compensating refund)
    if (tx.type !== TransactionType.TRANSFER || !tx.pairedTransactionId) {
      await this.transactionRepository.updateStatus(
        tx.id,
        isSuccess ? TransactionStatus.COMPLETED : TransactionStatus.FAILED,
      );
      return;
    }

    // Stage 1: TRANSFER debit leg (negative amount)
    if (tx.amount < 0n) {
      if (!isSuccess) {
        await this.transactionRepository.updateStatuses(
          [tx.id, tx.pairedTransactionId],
          TransactionStatus.FAILED,
        );
        return;
      }

      await this.transactionRepository.updateStatus(tx.id, TransactionStatus.COMPLETED);
      const credit = await this.transactionRepository.findById(tx.pairedTransactionId);
      if (credit && credit.status === TransactionStatus.IN_PROGRESS) {
        await this.kafkaService.produce<EventTransactionSavedData>({
          eventName: EventNameEnum.TransactionSaved,
          data: {
            userId: credit.userId,
            amount: credit.amount.toString(),
            transactionId: credit.id,
            transactionType: TransactionType.DEPOSIT,
          },
        });
      }
      return;
    }

    // Stage 2: TRANSFER credit leg (positive amount)
    if (isSuccess) {
      await this.transactionRepository.updateStatus(tx.id, TransactionStatus.COMPLETED);
      return;
    }

    // Credit failed after sender was already debited -> fail both legs and compensate sender.
    await this.transactionRepository.updateStatuses(
      [tx.id, tx.pairedTransactionId],
      TransactionStatus.FAILED,
    );

    const debit = await this.transactionRepository.findById(tx.pairedTransactionId);
    if (debit) {
      const refund = await this.transactionRepository.createTransaction({
        userId: debit.userId,
        amount: tx.amount,
        type: TransactionType.DEPOSIT,
        transferId: tx.transferId,
      });

      await this.kafkaService.produce<EventTransactionSavedData>({
        eventName: EventNameEnum.TransactionSaved,
        data: {
          userId: refund.userId,
          amount: refund.amount.toString(),
          transactionId: refund.id,
          transactionType: TransactionType.DEPOSIT,
        },
      });
    }
  }

  async getTransaction(id: string): Promise<TransactionResponse> {
    const principal = this.authContext.requireUser();
    const transaction = await this.transactionRepository.findById(id);
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    await this.authorization.authorize(TransactionPolicy, 'readOwn', principal, transaction);
    return toTransactionResponse(transaction);
  }

  async getTransactions(
    params: GetTransactionsFilterInput,
  ): Promise<{ items: TransactionResponse[]; total: number }> {
    const principal = this.authContext.requireUser();
    const scopedUserIds =
      principal.kind === 'user' ? [principal.userId] : toStringArray(params.userIds);

    const { items, total } = await this.transactionRepository.findAndCount({
      ids: toStringArray(params.ids),
      userIds: scopedUserIds,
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
