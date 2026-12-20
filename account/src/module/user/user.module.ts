import { Module } from '@nestjs/common';
import { KafkaModule } from '@project-n/shared';
import { DatabaseModule } from '../database/database.module.js';
import { UserController } from './user.controller.js';
import { UserKafkaController } from './user.kafka-controller.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

@Module({
  imports: [DatabaseModule, KafkaModule],
  providers: [UserService, UserRepository],
  controllers: [UserController, UserKafkaController],
})
export class UserModule {}
