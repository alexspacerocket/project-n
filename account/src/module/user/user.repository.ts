import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { DeepPartial, SelectQueryBuilder } from 'typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from './entities/user.entity.js';
import type { CheckExistUserParams, SearchUserParams } from './user.types.js';

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async createUser<T extends DeepPartial<UserEntity>>(entity: T): Promise<UserEntity> {
    return this.userRepository.save(entity);
  }

  async findById(userId: string): Promise<UserEntity | null> {
    return this.userRepository.findOneBy({ userId });
  }

  async findByLogin(login: string): Promise<UserEntity | null> {
    return this.userRepository.findOneBy({ login });
  }

  async findAndCount(params: SearchUserParams): Promise<{ items: UserEntity[]; total: number }> {
    const [items, total] = await this.qb(params).getManyAndCount();
    return { items, total };
  }

  async updateUser(params: DeepPartial<UserEntity> & { userId: string }): Promise<void> {
    const { userId, ...data } = params;
    await this.userRepository.update({ userId }, data);
  }

  async deleteUser(id: string): Promise<void> {
    await this.userRepository.delete({ userId: id });
  }

  async checkExistUser(params: CheckExistUserParams, alias = 'user'): Promise<boolean> {
    const query = this.userRepository.createQueryBuilder(alias);

    query.where(`${alias}.login = :login`, { login: params.login });
    query.orWhere(`${alias}.phone = :phone`, { phone: params.phone });

    const result = await query.getOne();
    return Boolean(result);
  }

  qb(params: SearchUserParams = {}, alias = 'user'): SelectQueryBuilder<UserEntity> {
    const query = this.userRepository.createQueryBuilder(alias);

    if (params.userIds?.length) {
      query.andWhere(`${alias}.userId in (:...userIds)`, { userIds: params.userIds });
    }

    if (params.phones?.length) {
      query.andWhere(`${alias}.phone in (:...phones)`, { phones: params.phones });
    }

    if (params.login) {
      query.andWhere(`${alias}.login = :login`, { login: params.login });
    }

    // Paginate
    if (params.take) {
      query.take(params.take);
    }

    if (params.skip) {
      query.skip(params.skip);
    }

    return query;
  }
}
