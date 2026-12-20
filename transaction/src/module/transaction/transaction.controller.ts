import { Controller } from '@nestjs/common';
import { TransactionService } from './transaction.service.js';

@Controller()
export class TransactionController {
  constructor(private readonly transactionService: TransactionService) {}
}
