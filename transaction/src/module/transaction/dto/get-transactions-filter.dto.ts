import { ApiProperty } from '@nestjs/swagger';
import { Expose, Transform, Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { TransactionStatus, TransactionType } from '../transaction.types.js';

export class GetTransactionsFilterDto {
  @ApiProperty({
    description: 'Идентификаторы транзакций',
    required: false,
    type: [String],
  })
  @Expose()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null) return value;
    return Array.isArray(value) ? value : [value];
  })
  @IsString({ each: true })
  readonly ids?: string[];

  @ApiProperty({
    description: 'Идентификаторы пользователей',
    required: false,
    type: [String],
  })
  @Expose()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null) return value;
    return Array.isArray(value) ? value : [value];
  })
  @IsString({ each: true })
  readonly userIds?: string[];

  @ApiProperty({
    description: 'Суммы в копейках',
    required: false,
    type: [String],
  })
  @Expose()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null) return value;
    return Array.isArray(value) ? value : [value];
  })
  @IsString({ each: true })
  readonly amounts?: string[];

  @ApiProperty({
    description: 'Тип транзакции',
    required: false,
    enum: TransactionType,
  })
  @Expose()
  @IsOptional()
  @IsEnum(TransactionType)
  readonly type?: TransactionType;

  @ApiProperty({
    description: 'Статус транзакции',
    required: false,
    enum: TransactionStatus,
  })
  @Expose()
  @IsOptional()
  @IsEnum(TransactionStatus)
  readonly status?: TransactionStatus;

  @ApiProperty({
    description: 'Количество записей на странице',
    required: false,
    type: Number,
    example: 20,
  })
  @Expose()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  readonly take?: number;

  @ApiProperty({
    description: 'Смещение (количество пропускаемых записей)',
    required: false,
    type: Number,
    example: 0,
  })
  @Expose()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  readonly skip?: number;
}
