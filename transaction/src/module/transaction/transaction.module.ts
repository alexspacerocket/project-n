import { Module } from '@nestjs/common';
import { KafkaModule } from '@project-n/shared/kafka';
import { DatabaseModule } from '../database/database.module.js';
import { JwtBearerAuth } from '../security/jwt-bearer.auth.js';
import { TransactionPolicy } from '../security/transaction.policy.js';
import { TransactionController } from './transaction.controller.js';
import { TransactionKafkaController } from './transaction.kafka-controller.js';
import { TransactionRepository } from './transaction.repository.js';
import { TransactionService } from './transaction.service.js';

@Module({
  imports: [DatabaseModule, KafkaModule],
  controllers: [TransactionController, TransactionKafkaController],
  providers: [TransactionService, TransactionRepository, JwtBearerAuth, TransactionPolicy],
})
export class TransactionModule {}
