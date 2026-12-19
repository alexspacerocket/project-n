import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export default class GetUserFilterDto {
  @ApiProperty({
    description: '',
    type: [String],
    required: false,
    example: ['518f7913-3668-4c0a-c0f1-c742e251acaf'],
  })
  @IsOptional()
  @IsString({ each: true, message: 'Поля в массиве "userIds" должны быть строками' })
  readonly userIds?: string[];

  @ApiProperty({
    description: '',
    type: [String],
    required: false,
    example: ['79001110102', '79001110103'],
  })
  @IsOptional()
  @IsString({ each: true, message: 'Поля в массиве "phones" должны быть строками' })
  readonly phones?: string[];

  @ApiProperty({
    description: '',
    type: String,
    required: false,
    example: 'login',
  })
  @IsOptional()
  @IsString()
  readonly login?: string;

  @ApiProperty({
    description: '',
    type: Number,
    required: false,
    example: 20,
  })
  @IsOptional()
  @IsNumber()
  readonly take?: number;

  @ApiProperty({
    description: '',
    type: Number,
    required: false,
    example: 20,
  })
  @IsOptional()
  @IsNumber()
  readonly skip?: number;
}
