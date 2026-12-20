import { Module } from '@nestjs/common';
import { KafkaModule } from '@project-n/shared';
import { DatabaseModule } from '../database/database.module.js';
import { TransactionController } from './transaction.controller.js';
import { TransactionKafkaController } from './transaction.kafka-controller.js';
import { TransactionRepository } from './transaction.repository.js';
import { TransactionService } from './transaction.service.js';

@Module({
  imports: [DatabaseModule, KafkaModule],
  controllers: [TransactionController, TransactionKafkaController],
  providers: [TransactionService, TransactionRepository],
})
export class TransactionModule {}
