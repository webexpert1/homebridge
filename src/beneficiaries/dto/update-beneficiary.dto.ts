import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsOptional,
    IsString,
    MinLength,
  } from 'class-validator';
  
  export class UpdateBeneficiaryDto {
    @ApiPropertyOptional({ example: 'John Okafor' })
    @IsOptional()
    @IsString()
    @MinLength(2)
    name?: string;
  }