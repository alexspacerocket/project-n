import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CreateTransactionDto } from './dto/create-transaction.dto.js';
import { GetTransactionsFilterDto } from './dto/get-transactions-filter.dto.js';
import { TransactionDto } from './dto/transaction.dto.js';
import { TransactionService } from './transaction.service.js';

@ApiTags('transaction')
@Controller()
export class TransactionController {
  constructor(private readonly transactionService: TransactionService) {}

  @Post()
  @ApiCreatedResponse({ description: 'Транзакция успешно создана' })
  create(@Body() dto: CreateTransactionDto): Promise<void> {
    return this.transactionService.create(dto);
  }

  @Get()
  @ApiOkResponse({ description: 'Список транзакций с общим количеством' })
  getTransactions(
    @Query() query: GetTransactionsFilterDto,
  ): Promise<{ items: TransactionDto[]; total: number }> {
    return this.transactionService.getTransactions(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: TransactionDto })
  getOne(@Param('id', ParseUUIDPipe) id: string): Promise<TransactionDto> {
    return this.transactionService.getTransaction(id);
  }
}
