import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { EventNameEnum, type EventTransactionSavedData } from '@project-n/shared';
import { UserService } from './user.service.js';

@Controller()
export class UserKafkaController {
  constructor(private readonly userService: UserService) {}

  @EventPattern(EventNameEnum.TransactionSaved)
  async handleTransactionSaved(@Payload() message: EventTransactionSavedData): Promise<void> {
    await this.userService.handleTransactionSaved(message);
  }
}
