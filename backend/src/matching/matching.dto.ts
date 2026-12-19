import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { toInt } from '../common/validation/transforms';
import { AvatarColor } from '../generated/prisma/client';

export const MATCHES_DEFAULT_LIMIT = 10;
export const MATCHES_MAX_LIMIT = 50;

export class MatchQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: MATCHES_MAX_LIMIT, default: MATCHES_DEFAULT_LIMIT })
  @IsOptional()
  @Transform(toInt)
  @IsInt({ message: 'limit must be an integer.' })
  @Min(1, { message: 'limit must be at least 1.' })
  @Max(MATCHES_MAX_LIMIT, { message: `limit must be at most ${MATCHES_MAX_LIMIT}.` })
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Transform(toInt)
  @IsInt({ message: 'offset must be an integer.' })
  @Min(0, { message: 'offset must be at least 0.' })
  offset?: number;

  @ApiPropertyOptional({ description: 'Only students who have this skill name' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  skill?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, description: 'Minimum match percentage' })
  @IsOptional()
  @Transform(toInt)
  @IsInt({ message: 'minScore must be an integer.' })
  @Min(1, { message: 'minScore must be between 1 and 100.' })
  @Max(100, { message: 'minScore must be between 1 and 100.' })
  minScore?: number;
}

export class StudentIdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'userId must be a valid UUID.' })
  userId: string;
}

/**
 * Frontend `Match`, plus the data behind the score. Public profile fields
 * only: no e-mail, bio, avatar data or account details.
 */
export class MatchDto {
  @ApiProperty({ format: 'uuid', description: 'The matched student’s user id' })
  id: string;
  @ApiProperty()
  name: string;
  @ApiProperty({ example: 'SA' })
  initials: string;
  @ApiProperty()
  education: string;
  @ApiProperty({ type: [String], description: 'The matched student’s skills' })
  skills: string[];
  @ApiProperty({ minimum: 0, maximum: 100, description: 'round(shared skills / your skills × 100)' })
  score: number;
  @ApiProperty({ example: 'Shares 2 of your 3 skills: React, Node.js.' })
  explanation: string;
  @ApiProperty({ enum: Object.values(AvatarColor) })
  color: AvatarColor;
  @ApiProperty({ type: [String], description: 'Skills that produced the score' })
  sharedSkills: string[];
  @ApiProperty({ type: [String], description: 'Shared interests (shown for context, not scored)' })
  sharedInterests: string[];
}
