import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../common/pagination';
import { toBool, toInt, trimString } from '../common/validation/transforms';

/** Default page size for GET /projects; the response stays a plain array (frontend contract). */
export const PROJECTS_DEFAULT_LIMIT = 50;

export class CreateProjectDto {
  @ApiProperty({ maxLength: 100 })
  @Transform(trimString)
  @IsString({ message: 'title is required.' })
  @IsNotEmpty({ message: 'title is required.' })
  @MaxLength(100, { message: 'title must be at most 100 characters.' })
  title: string;

  @ApiProperty({ minLength: 20, maxLength: 2000 })
  @Transform(trimString)
  @IsString({ message: 'description is required.' })
  @MinLength(20, { message: 'description must be at least 20 characters.' })
  @MaxLength(2000, { message: 'description must be at most 2000 characters.' })
  description: string;

  @ApiProperty({ description: 'An interest name from the catalogue', example: 'Web Development' })
  @IsString({ message: 'category is required.' })
  @IsNotEmpty({ message: 'category is required.' })
  @MaxLength(64)
  category: string;

  @ApiProperty({ type: [String], description: 'Required skill names from the catalogue', example: ['React', 'Node.js'] })
  @IsArray({ message: 'skills must be a list.' })
  @ArrayMinSize(1, { message: 'Select at least one required skill.' })
  @ArrayMaxSize(27)
  @IsString({ each: true, message: 'each skill must be a skill name.' })
  skills: string[];
}

export class ProjectListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Case-insensitive search in title and description' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Only projects requiring this skill name' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  skill?: string;

  @ApiPropertyOptional({ description: 'Category (interest) name' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  category?: string;

  @ApiPropertyOptional({ description: 'Only the caller’s own projects' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean({ message: 'mine must be true or false.' })
  mine?: boolean;

  @ApiPropertyOptional({ enum: ['newest', 'oldest', 'title'], default: 'newest' })
  @IsOptional()
  @IsIn(['newest', 'oldest', 'title'], { message: 'sort must be newest, oldest or title.' })
  sort?: 'newest' | 'oldest' | 'title';
}

/** Frontend `Project`, plus owner identity/status and creation time. */
export class ProjectDto {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  title: string;
  @ApiProperty()
  description: string;
  @ApiProperty({ type: [String] })
  skills: string[];
  @ApiProperty({ description: 'Owner display name' })
  owner: string;
  @ApiProperty({ format: 'uuid' })
  ownerId: string;
  @ApiProperty({ description: 'False when the owner account is deactivated' })
  ownerActive: boolean;
  @ApiProperty({ description: 'Member count (starts at 1: the owner)' })
  members: number;
  @ApiProperty()
  category: string;
  @ApiProperty()
  createdAt: string;
}

export class RecommendedProjectDto extends ProjectDto {
  @ApiProperty({ type: [String], description: 'Project skills the student already has' })
  matchingSkills: string[];
  @ApiProperty({ description: 'round(matching skills / project skills × 100)' })
  skillCoverage: number;
}

export class RecommendedQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 10 })
  @IsOptional()
  @Transform(toInt)
  @IsInt({ message: 'limit must be an integer from 1 to 50.' })
  @Min(1, { message: 'limit must be an integer from 1 to 50.' })
  @Max(50, { message: 'limit must be an integer from 1 to 50.' })
  limit?: number;
}
