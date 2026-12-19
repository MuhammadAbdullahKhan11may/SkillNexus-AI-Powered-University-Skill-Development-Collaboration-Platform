import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsNotEmpty, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';

/** The approved proficiency scale: 1 (Beginner) … 5 (Expert). */
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;

export class LevelDto {
  @ApiProperty({ minimum: MIN_LEVEL, maximum: MAX_LEVEL, example: 3 })
  @IsInt({ message: 'level must be an integer from 1 to 5.' })
  @Min(MIN_LEVEL, { message: 'level must be an integer from 1 to 5.' })
  @Max(MAX_LEVEL, { message: 'level must be an integer from 1 to 5.' })
  level: number;
}

export class SkillEntryDto extends LevelDto {
  @ApiProperty({ example: 'React' })
  @IsString({ message: 'name must be a skill name.' })
  @IsNotEmpty({ message: 'name must be a skill name.' })
  @MaxLength(64)
  name: string;
}

export class ReplaceSkillsDto {
  @ApiProperty({ type: [SkillEntryDto] })
  @IsArray({ message: 'skills must be a list.' })
  @ArrayMaxSize(27, { message: 'skills cannot list more entries than the catalogue.' })
  @ValidateNested({ each: true })
  @Type(() => SkillEntryDto)
  skills: SkillEntryDto[];
}

export class StudentSkillDto {
  @ApiProperty()
  skillId: number;
  @ApiProperty()
  name: string;
  @ApiProperty({ minimum: MIN_LEVEL, maximum: MAX_LEVEL })
  level: number;
}
