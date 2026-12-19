import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AvatarColor, type Prisma } from '../generated/prisma/client';

/** Prisma selection for the frontend `Profile` shape (src/types/index.ts). Never selects secrets. */
export const PROFILE_SELECT = {
  id: true,
  email: true,
  profile: {
    select: { name: true, education: true, bio: true, avatar: true, avatarColor: true, discoverable: true, careerId: true },
  },
  skills: { orderBy: { position: 'asc' }, select: { level: true, skill: { select: { name: true } } } },
  interests: { orderBy: { position: 'asc' }, select: { interest: { select: { name: true } } } },
} satisfies Prisma.UserSelect;

export type ProfileRecord = Prisma.UserGetPayload<{ select: typeof PROFILE_SELECT }>;

export class SkillLevelDto {
  @ApiProperty({ example: 'React' })
  name: string;

  @ApiProperty({ minimum: 1, maximum: 5, example: 3 })
  level: number;
}

export class ProfileDto {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  name: string;
  @ApiProperty()
  email: string;
  @ApiProperty()
  education: string;
  @ApiProperty()
  bio: string;
  @ApiProperty({ type: [SkillLevelDto] })
  skills: SkillLevelDto[];
  @ApiProperty({ type: [String] })
  interests: string[];
  @ApiProperty({ type: String, nullable: true })
  careerId: string | null;
  @ApiPropertyOptional({ description: 'JPEG or PNG data URL' })
  avatar?: string;
  @ApiProperty({ enum: Object.values(AvatarColor) })
  avatarColor: AvatarColor;
  @ApiProperty({ description: 'Opt-in to appear in teammate matching' })
  discoverable: boolean;
}

export class SessionDto {
  @ApiProperty()
  access_token: string;
  @ApiProperty({ example: 'bearer' })
  token_type: 'bearer';
  @ApiProperty({ type: ProfileDto })
  user: ProfileDto;
}

export function toProfile(record: ProfileRecord): ProfileDto {
  const profile = record.profile;
  return {
    id: record.id,
    name: profile?.name ?? '',
    email: record.email,
    education: profile?.education ?? '',
    bio: profile?.bio ?? '',
    skills: record.skills.map((s) => ({ name: s.skill.name, level: s.level })),
    interests: record.interests.map((i) => i.interest.name),
    careerId: profile?.careerId ?? null,
    ...(profile?.avatar ? { avatar: profile.avatar } : {}),
    avatarColor: profile?.avatarColor ?? AvatarColor.purple,
    discoverable: profile?.discoverable ?? false,
  };
}
