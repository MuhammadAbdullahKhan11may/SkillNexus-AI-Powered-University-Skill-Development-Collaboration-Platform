import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../common/pagination';
import { trimString } from '../common/validation/transforms';
import { RoadmapArchiveReason, RoadmapSource } from '../generated/prisma/client';
import type { ProgressStatus } from './progress';

export const MAX_STEPS = 50;
export const MAX_RESOURCES_PER_STEP = 20;

const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true };

// ───────────── Requests ─────────────

export class ResourceInputDto {
  @ApiProperty({ maxLength: 200 })
  @Transform(trimString)
  @IsString({ message: 'title is required.' })
  @IsNotEmpty({ message: 'title is required.' })
  @MaxLength(200)
  title: string;

  @ApiProperty({ maxLength: 2048, example: 'https://developer.mozilla.org/' })
  @IsString({ message: 'url must be an http(s) URL.' })
  @MaxLength(2048)
  @IsUrl(URL_OPTIONS, { message: 'url must be an http(s) URL.' })
  url: string;
}

export class UpdateResourceDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'title cannot be empty.' })
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ maxLength: 2048 })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsUrl(URL_OPTIONS, { message: 'url must be an http(s) URL.' })
  url?: string;
}

export class StepInputDto {
  @ApiProperty({ maxLength: 200 })
  @Transform(trimString)
  @IsString({ message: 'title is required.' })
  @IsNotEmpty({ message: 'title is required.' })
  @MaxLength(200)
  title: string;

  @ApiProperty({ maxLength: 5000 })
  @Transform(trimString)
  @IsString({ message: 'description is required.' })
  @IsNotEmpty({ message: 'description is required.' })
  @MaxLength(5000)
  description: string;

  @ApiProperty({ maxLength: 50, example: '2 weeks' })
  @Transform(trimString)
  @IsString({ message: 'duration is required.' })
  @IsNotEmpty({ message: 'duration is required.' })
  @MaxLength(50)
  duration: string;

  @ApiProperty({ type: [ResourceInputDto] })
  @IsArray({ message: 'resources must be a list.' })
  @ArrayMaxSize(MAX_RESOURCES_PER_STEP)
  @ValidateNested({ each: true })
  @Type(() => ResourceInputDto)
  resources: ResourceInputDto[];
}

/**
 * The persistence boundary for roadmaps, including AI-generated ones: the AI
 * integration produces this payload and the backend validates and stores it.
 * Step order is the array order.
 */
export class CreateRoadmapDto {
  @ApiProperty({ enum: Object.values(RoadmapSource) })
  @IsIn(Object.values(RoadmapSource), { message: 'source must be "demo" or "ai".' })
  source: RoadmapSource;

  @ApiPropertyOptional({ format: 'uuid', description: 'Defaults to the current analysis; must be the current analysis' })
  @IsOptional()
  @IsUUID('all', { message: 'analysisId must be a valid UUID.' })
  analysisId?: string;

  @ApiPropertyOptional({ description: 'If given, must equal the analysis career (career association check)' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  careerId?: string;

  @ApiProperty({ type: [StepInputDto] })
  @IsArray({ message: 'steps must be a list.' })
  @ArrayMinSize(1, { message: 'A roadmap needs at least one step.' })
  @ArrayMaxSize(MAX_STEPS)
  @ValidateNested({ each: true })
  @Type(() => StepInputDto)
  steps: StepInputDto[];
}

/** Payload returned by the AI generator: same rules, without source (always "ai"). */
export class GeneratedRoadmapDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  careerId?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_STEPS)
  @ValidateNested({ each: true })
  @Type(() => StepInputDto)
  steps: StepInputDto[];
}

export class UpdateStepDto {
  @ApiPropertyOptional({ description: 'Mark complete (true) or reopen (false)' })
  @IsOptional()
  @IsBoolean({ message: 'completed must be true or false.' })
  completed?: boolean;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'title cannot be empty.' })
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'description cannot be empty.' })
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'duration cannot be empty.' })
  @MaxLength(50)
  duration?: string;
}

export class ReorderStepsDto {
  @ApiProperty({ type: [String], description: 'Every step id of the roadmap, in the new order' })
  @IsArray({ message: 'stepIds must be a list.' })
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_STEPS)
  @ArrayUnique({ message: 'stepIds must not repeat.' })
  @IsUUID('all', { each: true, message: 'each step id must be a valid UUID.' })
  stepIds: string[];
}

export class RoadmapListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['active', 'archived', 'all'], default: 'all' })
  @IsOptional()
  @IsIn(['active', 'archived', 'all'], { message: 'status must be active, archived or all.' })
  status?: 'active' | 'archived' | 'all';
}

export class IdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'id must be a valid UUID.' })
  id: string;
}

export class StepIdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'stepId must be a valid UUID.' })
  stepId: string;
}

// ───────────── Responses ─────────────

export class ResourceDto {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  title: string;
  @ApiProperty()
  url: string;
}

/** Frontend `RoadmapStep`, plus `position` and `completedAt`. */
export class StepDto {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  position: number;
  @ApiProperty()
  title: string;
  @ApiProperty()
  description: string;
  @ApiProperty()
  duration: string;
  @ApiProperty({ type: [ResourceDto] })
  resources: ResourceDto[];
  @ApiProperty()
  completed: boolean;
  @ApiProperty({ type: String, nullable: true })
  completedAt: string | null;
}

export class ProgressDto {
  @ApiProperty()
  totalSteps: number;
  @ApiProperty()
  completedSteps: number;
  @ApiProperty()
  remainingSteps: number;
  @ApiProperty({ minimum: 0, maximum: 100 })
  percentage: number;
  @ApiProperty({ enum: ['not_started', 'in_progress', 'completed'] })
  status: ProgressStatus;
}

/** Frontend `Roadmap`, plus lifecycle metadata and progress. */
export class RoadmapDto {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  careerTitle: string;
  @ApiProperty({ type: [StepDto] })
  steps: StepDto[];
  @ApiProperty({ enum: Object.values(RoadmapSource) })
  source: RoadmapSource;
  @ApiProperty({ format: 'uuid' })
  analysisId: string;
  @ApiProperty()
  careerId: string;
  @ApiProperty()
  createdAt: string;
  @ApiProperty({ type: String, nullable: true })
  archivedAt: string | null;
  @ApiProperty({ enum: Object.values(RoadmapArchiveReason), nullable: true })
  archiveReason: RoadmapArchiveReason | null;
  @ApiProperty({ description: 'True for the single active roadmap' })
  active: boolean;
  @ApiProperty({ type: ProgressDto })
  progress: ProgressDto;
}

export class RoadmapPageDto {
  @ApiProperty({ type: [RoadmapDto] })
  items: RoadmapDto[];
  @ApiProperty()
  total: number;
  @ApiProperty()
  limit: number;
  @ApiProperty()
  offset: number;
}
