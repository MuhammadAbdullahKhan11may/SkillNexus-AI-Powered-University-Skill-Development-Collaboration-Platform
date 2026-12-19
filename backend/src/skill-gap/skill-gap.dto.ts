import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { GapStatus } from '../generated/prisma/client';

export class AnalyzeDto {
  @ApiProperty({ example: 'data-scientist' })
  @IsString({ message: 'careerId is required.' })
  @IsNotEmpty({ message: 'careerId is required.' })
  @MaxLength(64)
  careerId: string;
}

export class UuidParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'id must be a valid UUID.' })
  id: string;
}

/** Frontend `GapItem`, plus `skillId`. */
export class GapItemDto {
  @ApiProperty()
  skillId: number;
  @ApiProperty({ description: 'Skill name at analysis time (historical snapshot)' })
  name: string;
  @ApiProperty({ minimum: 0, maximum: 5 })
  current: number;
  @ApiProperty({ minimum: 1, maximum: 5 })
  target: number;
  @ApiProperty({ enum: Object.values(GapStatus) })
  status: GapStatus;
}

/** Frontend `GapResult`, plus id, counts and validity. */
export class GapResultDto {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  careerId: string;
  @ApiProperty({ description: 'Career title at analysis time (historical snapshot)' })
  careerTitle: string;
  @ApiProperty({ minimum: 0, maximum: 100 })
  percentage: number;
  @ApiProperty()
  matchedCount: number;
  @ApiProperty()
  totalCount: number;
  @ApiProperty({ type: [GapItemDto] })
  items: GapItemDto[];
  @ApiProperty()
  analyzedAt: string;
  @ApiProperty({ type: String, nullable: true, description: 'Set when a later skill or career change made it stale' })
  invalidatedAt: string | null;
  @ApiProperty({ description: 'True for the analysis currently in effect for the student' })
  current: boolean;
}

export class GapHistoryPageDto {
  @ApiProperty({ type: [GapResultDto] })
  items: GapResultDto[];
  @ApiProperty()
  total: number;
  @ApiProperty()
  limit: number;
  @ApiProperty()
  offset: number;
}
