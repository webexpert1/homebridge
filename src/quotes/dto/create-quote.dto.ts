import { ApiProperty } from '@nestjs/swagger';
import {
    IsIn,
    IsString,
    Matches,
  } from 'class-validator';
  
  export class CreateQuoteDto {
    @ApiProperty({ example: 'GBP' })
    @IsIn(['GBP', 'USD', 'EUR', 'NGN'])
    sourceCurrency: string;
  
    @ApiProperty({ example: '100' })
    @IsString()
    @Matches(/^\d+(\.\d{1,2})?$/, {
      message:
        'sourceAmount must be a valid monetary amount',
    })
    sourceAmount: string;
  
    @ApiProperty({ example: 'NGN' })
    @IsIn(['NGN'])
    destinationCurrency: string;
  }