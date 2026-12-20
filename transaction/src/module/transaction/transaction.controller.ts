import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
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
@Controller()
export class TransactionController {
  constructor(private readonly transactionService: TransactionService) {}

  @Post()
  @ApiCreatedResponse({ description: 'Транзакция успешно создана' })
  create(@Body({ schema: createTransactionSchema }) body: CreateTransactionInput): Promise<void> {
    return this.transactionService.create(body);
  }

  @Get()
  @ApiOkResponse({ description: 'Список транзакций с общим количеством' })
  getTransactions(
    @Query({ schema: getTransactionsFilterSchema }) query: GetTransactionsFilterInput,
  ): Promise<{ items: TransactionResponse[]; total: number }> {
    return this.transactionService.getTransactions(query);
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Данные транзакции' })
  getOne(
    @Param('id', { schema: transactionIdParamSchema }) id: string,
  ): Promise<TransactionResponse> {
    return this.transactionService.getTransaction(id);
  }
}
