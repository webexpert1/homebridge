import { ApiProperty } from '@nestjs/swagger';
import {
    IsString,
  } from 'class-validator';
  
  export class InitializePaymentDto {
    @IsString()
    @ApiProperty({ example: '1234567890' })
    transactionId: string;
  }