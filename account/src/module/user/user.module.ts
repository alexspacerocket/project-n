import { Module } from '@nestjs/common';
import { KafkaModule } from '@project-n/shared/kafka';
import { DatabaseModule } from '../database/database.module.js';
import { InternalApiKeyAuth } from '../security/internal-api-key.auth.js';
import { JwtBearerAuth } from '../security/jwt-bearer.auth.js';
import { UserPolicy } from '../security/user.policy.js';
import { UserController } from './user.controller.js';
import { UserKafkaController } from './user.kafka-controller.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

@Module({
  imports: [DatabaseModule, KafkaModule],
  providers: [UserService, UserRepository, JwtBearerAuth, InternalApiKeyAuth, UserPolicy],
  controllers: [UserController, UserKafkaController],
})
export class UserModule {}
