import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { TransactionStatus } from '@project-n/shared';
import type { DeepPartial, EntityManager, SelectQueryBuilder } from 'typeorm';
import { Repository } from 'typeorm';
import { TransactionEntity } from './entities/transaction.entity.js';
import type { FindTransactionParams } from './transaction.types.js';

@Injectable()
export class TransactionRepository {
  constructor(
    @InjectRepository(TransactionEntity)
    private readonly transactionRepository: Repository<TransactionEntity>,
  ) {}

  async createTransaction<T extends DeepPartial<TransactionEntity>>(
    entity: T,
    manager?: EntityManager,
  ): Promise<TransactionEntity> {
    const repository = manager
      ? manager.getRepository(TransactionEntity)
      : this.transactionRepository;
    return repository.save(entity);
  }

  async updateStatus(id: string, status: TransactionStatus): Promise<void> {
    await this.transactionRepository.update({ id }, { status });
  }

  async findById(id: string): Promise<TransactionEntity | null> {
    return this.transactionRepository.findOneBy({ id });
  }

  async findAndCount(
    params: FindTransactionParams,
  ): Promise<{ items: TransactionEntity[]; total: number }> {
    const [items, total] = await this.qb(params).getManyAndCount();
    return { items, total };
  }

  qb(
    params: FindTransactionParams = {},
    alias = 'transaction',
  ): SelectQueryBuilder<TransactionEntity> {
    const { userIds, ids, amounts, type, status, take, skip } = params;
    const query = this.transactionRepository.createQueryBuilder(alias);

    if (userIds?.length) {
      query.andWhere(`${alias}.userId in (:...userIds)`, { userIds });
    }

    if (ids?.length) {
      query.andWhere(`${alias}.id in (:...ids)`, { ids });
    }

    if (amounts?.length) {
      query.andWhere(`${alias}.amount in (:...amounts)`, { amounts });
    }

    if (type) {
      query.andWhere(`${alias}.type = :type`, { type });
    }

    if (status) {
      query.andWhere(`${alias}.status = :status`, { status });
    }

    // Paginate
    if (take !== undefined) {
      query.take(take);
    }

    if (skip !== undefined) {
      query.skip(skip);
    }

    return query;
  }
}
