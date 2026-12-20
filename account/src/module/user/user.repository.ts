import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { DeepPartial, SelectQueryBuilder } from 'typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from './entities/user.entity.js';
import type { ChangeBalanceParams, CheckExistUserParams, SearchUserParams } from './user.types.js';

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
    return this.userRepository.findOneBy({ login, isDeleted: false });
  }

  async findAndCount(params: SearchUserParams): Promise<{ items: UserEntity[]; total: number }> {
    const [items, total] = await this.qb(params).getManyAndCount();
    return { items, total };
  }

  async updateUser(params: DeepPartial<UserEntity> & { userId: string }): Promise<void> {
    const { userId, ...data } = params;
    delete data.balance;
    delete data.isDeleted;
    await this.userRepository.update({ userId, isDeleted: false }, data);
  }

  async changeBalance(params: ChangeBalanceParams): Promise<void> {
    const { userId, balance } = params;
    await this.userRepository.update({ userId, isDeleted: false }, { balance });
  }

  async deleteUser(userId: string): Promise<void> {
    await this.userRepository.update({ userId }, { isDeleted: true });
  }

  async checkExistUser(params: CheckExistUserParams, alias = 'user'): Promise<boolean> {
    const query = this.userRepository.createQueryBuilder(alias);

    query
      .where(`(${alias}.login = :login OR ${alias}.phone = :phone)`, {
        login: params.login,
        phone: params.phone,
      })
      .andWhere(`${alias}.isDeleted = :isDeleted`, { isDeleted: false });

    const result = await query.getOne();
    return Boolean(result);
  }

  qb(params: SearchUserParams = {}, alias = 'user'): SelectQueryBuilder<UserEntity> {
    const query = this.userRepository.createQueryBuilder(alias);

    query.andWhere(`${alias}.isDeleted = :isDeleted`, { isDeleted: false });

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
