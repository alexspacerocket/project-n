import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { KafkaModule } from '../../config/kafka/kafka.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { UserEntity } from './entities/user.entity.js';
import { UserController } from './user.controller.js';
import { UserKafkaController } from './user.kafka-controller.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity]), DatabaseModule, KafkaModule],
  providers: [UserService, UserRepository],
  controllers: [UserController, UserKafkaController],
})
export class UserModule {}
