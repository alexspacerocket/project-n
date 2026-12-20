import { ApiProperty } from '@nestjs/swagger';
import { Expose, plainToInstance } from 'class-transformer';
import { IsDate, IsEnum, IsString } from 'class-validator';
import type { TransactionEntity } from '../entities/transaction.entity.js';
import { TransactionStatus, TransactionType } from '../transaction.types.js';

export class TransactionDto {
  @ApiProperty({
    description: 'Идентификатор транзакции',
    type: String,
  })
  @Expose()
  @IsString()
  id: string;

  @ApiProperty({
    description: 'Идентификатор пользователя',
    type: String,
  })
  @Expose()
  @IsString()
  userId: string;

  @ApiProperty({
    description: 'Сумма в копейках',
    type: String,
  })
  @Expose()
  @IsString()
  amount: string;

  @ApiProperty({
    description: 'Тип транзакции',
    enum: TransactionType,
  })
  @Expose()
  @IsEnum(TransactionType)
  type: TransactionType;

  @ApiProperty({
    description: 'Статус транзакции',
    enum: TransactionStatus,
  })
  @Expose()
  @IsEnum(TransactionStatus)
  status: TransactionStatus;

  @ApiProperty({
    description: 'Дата создания транзакции',
    type: Date,
  })
  @Expose()
  @IsDate()
  createdAt: Date;

  @ApiProperty({
    description: 'Дата последнего обновления транзакции',
    type: Date,
  })
  @Expose()
  @IsDate()
  updatedAt: Date;

  constructor(entity?: Partial<TransactionEntity>) {
    if (entity) {
      return plainToInstance(TransactionDto, entity, { excludeExtraneousValues: true });
    }
  }
}
