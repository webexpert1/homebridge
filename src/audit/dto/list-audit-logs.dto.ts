import { IsString, MinLength, MaxLength } from 'class-validator';

export class ResolveIssueDto {
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  resolutionNote: string;
}