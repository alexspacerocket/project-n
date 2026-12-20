import { Can } from '@nestjs/authorization';
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { TransactionPolicy } from '../security/transaction.policy.js';
import {
  type CreateTransactionInput,
  createTransactionSchema,
  type GetTransactionsFilterInput,
  getTransactionsFilterSchema,
  transactionIdParamSchema,
  type TransactionResponse,
} from './transaction.schemas.js';
import { TransactionService } from './transaction.service.js';

@ApiTags('transaction')
@ApiBearerAuth()
@Controller()
export class TransactionController {
  constructor(private readonly transactionService: TransactionService) {}

  @Can(TransactionPolicy, 'create')
  @Post()
  @ApiCreatedResponse({ description: 'Транзакция успешно создана' })
  create(@Body({ schema: createTransactionSchema }) body: CreateTransactionInput): Promise<void> {
    return this.transactionService.create(body);
  }

  @Can(TransactionPolicy, 'listOwn')
  @Get()
  @ApiOkResponse({ description: 'Список транзакций с общим количеством' })
  getTransactions(
    @Query({ schema: getTransactionsFilterSchema }) query: GetTransactionsFilterInput,
  ): Promise<{ items: TransactionResponse[]; total: number }> {
    return this.transactionService.getTransactions(query);
  }

  @Can.Anyone()
  @Get(':id')
  @ApiOkResponse({ description: 'Данные транзакции' })
  getOne(
    @Param('id', { schema: transactionIdParamSchema }) id: string,
  ): Promise<TransactionResponse> {
    return this.transactionService.getTransaction(id);
  }
}
