import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ example: 'OLD_REFRESH_TOKEN' })
  @IsString()
  @MinLength(32)
  refreshToken: string;
}