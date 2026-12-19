import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RedisModule } from '../../config/redis/redis.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { UserEntity } from './entities/user.entity.js';
import { UserController } from './user.controller.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity]), DatabaseModule, RedisModule],
  providers: [UserService, UserRepository],
  controllers: [UserController],
})
export class UserModule {}
