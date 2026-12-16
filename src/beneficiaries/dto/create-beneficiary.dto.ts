// import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
// import {
//   IsEmail,
//   IsIn,
//   IsOptional,
//   IsString,
//   Length,
//   Matches,
//   MinLength,
// } from 'class-validator';

export const BENEFICIARY_RELATIONSHIPS = [
  'Mother',
  'Father',
  'Son',
  'Daughter',
  'Brother',
  'Sister',
  'Spouse',
  'Friend',
  'Other',
] as const;

// export class CreateBeneficiaryDto {
//   @ApiProperty({ example: 'John Okafor' })
//   @IsString()
//   @MinLength(2)
//   name: string;

//   @ApiProperty({ example: '08012345678' })
//   @IsString()
//   @Matches(/^0[789][01]\d{8}$/, {
//     message: 'phone must be a valid Nigerian mobile number (e.g. 08012345678)',
//   })
//   phone: string;

//   @ApiPropertyOptional({ example: 'john@example.com' })
//   @IsOptional()
//   @IsEmail()
//   email?: string;

//   @ApiProperty({ example: 'Mother', enum: BENEFICIARY_RELATIONSHIPS })
//   @IsIn(BENEFICIARY_RELATIONSHIPS)
//   relationship: string;

//   @ApiProperty({ example: 'Lagos' })
//   @IsString()
//   @MinLength(2)
//   state: string;

//   @ApiPropertyOptional({ example: 'Ikeja' })
//   @IsOptional()
//   @IsString()
//   @MinLength(2)
//   city?: string;

//   @ApiProperty({ example: '0123456789' })
//   @IsString()
//   @Length(10, 10)
//   @Matches(/^\d{10}$/, {
//     message: 'Account number must contain exactly 10 digits',
//   })
//   accountNumber: string;

//   @ApiProperty({ example: '058' })
//   @IsString()
//   @MinLength(3)
//   bankCode: string;
// }
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export enum BeneficiaryRelationship {
  MOTHER = 'Mother',
  FATHER = 'Father',
  SON = 'Son',
  DAUGHTER = 'Daughter',
  BROTHER = 'Brother',
  SISTER = 'Sister',
  SPOUSE = 'Spouse',
  FRIEND = 'Friend',
  OTHER = 'Other',
}

export class CreateBeneficiaryDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  // @Matches(/^0[789]\d{9}$/, {
  //   message:
  //     'phone must be a valid Nigerian mobile number (e.g. 08012345678)',
  // })
  phone: string;

  @IsEnum(BeneficiaryRelationship)
  relationship: BeneficiaryRelationship;

  @IsString()
  @MinLength(2)
  state: string;

  @IsString()
  @MinLength(2)
  city: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @Matches(/^\d{10}$/, {
    message: 'accountNumber must be a valid 10-digit Nigerian account number',
  })
  accountNumber: string;

  @IsString()
  bankCode: string;
}