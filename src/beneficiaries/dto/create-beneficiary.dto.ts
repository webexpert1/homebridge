import { ApiProperty } from '@nestjs/swagger';
import {
    IsString,
    Length,
    Matches,
    MinLength,
  } from 'class-validator';
  
  export class CreateBeneficiaryDto {
    @ApiProperty({ example: 'John Okafor' })
    @IsString()
    @MinLength(2)
    name: string;
  
    @ApiProperty({ example: '0123456789' })
    @IsString()
    @Length(10, 10)
    @Matches(/^\d{10}$/, {
      message: 'Account number must contain exactly 10 digits',
    })
    accountNumber: string;
  
    @ApiProperty({ example: '058' })
    @IsString()
    @MinLength(3)
    bankCode: string;
  
    @ApiProperty({ example: 'GTBank' })
    @IsString()
    @MinLength(2)
    bankName: string;
  }