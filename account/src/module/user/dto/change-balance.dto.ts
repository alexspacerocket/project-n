import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum, IsNumberString, IsString } from 'class-validator';
import { TransactionType } from '../user.types.js';

export class ChangeBalanceDto {
  @ApiProperty({
    description: 'Идентификатор пользователя',
    required: true,
    type: String,
  })
  @Expose()
  @IsString()
  userId: string;

  @ApiProperty({
    description: 'Сумма в копейках',
    required: true,
    type: String,
  })
  @Expose()
  @IsNumberString({ no_symbols: true })
  amount: string;

  @ApiProperty({
    description: 'Тип транзакции',
    required: true,
    enum: TransactionType,
  })
  @Expose()
  @IsEnum(TransactionType)
  transactionType: TransactionType;
}
