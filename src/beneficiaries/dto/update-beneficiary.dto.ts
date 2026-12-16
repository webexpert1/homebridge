import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { BENEFICIARY_RELATIONSHIPS } from './create-beneficiary.dto';

export class UpdateBeneficiaryDto {
  @ApiPropertyOptional({ example: 'John Okafor' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional({ example: '08012345678' })
  @IsOptional()
  @Matches(/^0[789]\d{9}$/, {
    message: 
      'phone must be a valid nigerian mobile number (e.g. 08012345678)',
  })
  phone?: string;

  @ApiPropertyOptional({ example: 'john@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: 'Mother', enum: BENEFICIARY_RELATIONSHIPS })
  @IsOptional()
  @IsIn(BENEFICIARY_RELATIONSHIPS)
  relationship?: string;

  @ApiPropertyOptional({ example: 'Lagos' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  state?: string;

  @ApiPropertyOptional({ example: 'Ikeja' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  city?: string;
}
