import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { AvatarColor } from '../generated/prisma/client';
import { trimString } from '../common/validation/transforms';
import { AVATAR_MAX_DATA_URL_LENGTH } from './avatar';

export class UpdateProfileDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Name must be text.' })
  @IsNotEmpty({ message: 'Name is required.' })
  @MaxLength(100, { message: 'Name must be at most 100 characters.' })
  name?: string;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Education must be text.' })
  @MaxLength(150, { message: 'Education must be at most 150 characters.' })
  education?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Bio must be text.' })
  @MaxLength(500, { message: 'Bio must be at most 500 characters.' })
  bio?: string;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'JPEG/PNG data URL; empty string or null removes it' })
  @IsOptional()
  @ValidateIf((_o, value) => value !== null)
  @IsString({ message: 'Avatar must be a data URL string.' })
  @MaxLength(AVATAR_MAX_DATA_URL_LENGTH, { message: 'Avatar image must be 10 MB or smaller.' })
  avatar?: string | null;

  @ApiPropertyOptional({ enum: Object.values(AvatarColor) })
  @IsOptional()
  @IsEnum(AvatarColor, { message: `Avatar color must be one of: ${Object.values(AvatarColor).join(', ')}.` })
  avatarColor?: AvatarColor;

  @ApiPropertyOptional({ description: 'Opt-in to appear in teammate matching' })
  @IsOptional()
  @IsBoolean({ message: 'Discoverable must be true or false.' })
  discoverable?: boolean;
}

export class UpdateInterestsDto {
  @ApiProperty({ type: [String], example: ['Web Development', 'Data Science'] })
  @IsArray({ message: 'Interests must be a list.' })
  @ArrayMaxSize(50, { message: 'Too many interests.' })
  @IsString({ each: true, message: 'Each interest must be text.' })
  interests: string[];
}
