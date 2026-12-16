import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class CreateTransferDto {
  @ApiProperty({ example: 'cmupd9yo20001d88olzv91kob' })
  @IsString()
  quoteId: string;

  @ApiProperty({ example: 'cmupbokqh0000978omm0ibn0a' })
  @IsString()
  beneficiaryId: string;
}