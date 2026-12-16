import {
    IsEnum,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
  } from 'class-validator';
  import { Type } from 'class-transformer';
  import { TransactionStatus, TransactionType } from '@prisma/client';
  
  export class ListTransactionsDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page = 1;
  
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit = 20;
  
    @IsOptional()
    @IsEnum(TransactionStatus)
    status?: TransactionStatus;
  
    @IsOptional()
    @IsEnum(TransactionType)
    type?: TransactionType;
  
    @IsOptional()
    @IsString()
    reference?: string;
  }