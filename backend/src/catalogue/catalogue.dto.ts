import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../common/pagination';
import { trimString } from '../common/validation/transforms';
import { SkillLevelDto } from '../profile/profile.mapper';

export class SkillSearchQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Case-insensitive substring of the skill name' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(64)
  search?: string;

  @ApiPropertyOptional({ description: 'Only skills required by this career id' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  careerId?: string;
}

export class CareerQueryDto {
  @ApiPropertyOptional({ description: 'Exact category, e.g. "Data & AI"' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  category?: string;

  @ApiPropertyOptional({ description: 'Case-insensitive substring of title or description' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class SkillIdParamDto {
  @ApiProperty()
  @Type(() => Number)
  @IsInt({ message: 'skillId must be an integer.' })
  @Min(1, { message: 'skillId must be at least 1.' })
  skillId: number;
}

export class CareerIdParamDto {
  @ApiProperty({ example: 'data-scientist' })
  @IsString()
  @MaxLength(64)
  careerId: string;
}

export class SkillDto {
  @ApiProperty()
  id: number;
  @ApiProperty()
  name: string;
}

export class SkillRequirementDto {
  @ApiProperty()
  careerId: string;
  @ApiProperty()
  careerTitle: string;
  @ApiProperty({ minimum: 1, maximum: 5 })
  requiredLevel: number;
}

export class SkillDetailDto extends SkillDto {
  @ApiProperty({ type: [SkillRequirementDto] })
  requiredBy: SkillRequirementDto[];
}

export class SkillPageDto {
  @ApiProperty({ type: [SkillDto] })
  items: SkillDto[];
  @ApiProperty()
  total: number;
  @ApiProperty()
  limit: number;
  @ApiProperty()
  offset: number;
}

export class CareerRequirementDto extends SkillLevelDto {
  @ApiProperty()
  skillId: number;
}

/** Frontend `Career` shape (src/types/index.ts); `required` items also carry `skillId`. */
export class CareerDto {
  @ApiProperty({ example: 'data-scientist' })
  id: string;
  @ApiProperty()
  title: string;
  @ApiProperty()
  description: string;
  @ApiProperty()
  category: string;
  @ApiProperty({ type: [CareerRequirementDto] })
  required: CareerRequirementDto[];
  @ApiProperty()
  color: string;
  @ApiProperty()
  icon: string;
}
