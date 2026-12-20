import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { type EventBalanceChangedData, EventNameEnum } from '@project-n/shared';
import { TransactionService } from './transaction.service.js';

@Controller()
export class TransactionKafkaController {
  constructor(private readonly transactionService: TransactionService) {}

  @EventPattern(EventNameEnum.BalanceChanged)
  async handleBalanceChanged(@Payload() message: EventBalanceChangedData): Promise<void> {
    await this.transactionService.updateStatus(message);
  }
}
