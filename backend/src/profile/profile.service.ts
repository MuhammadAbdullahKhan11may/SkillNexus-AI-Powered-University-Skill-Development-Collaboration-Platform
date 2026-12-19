import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/errors/api.exception';
import type { ErrorDetailItem } from '../common/errors/api-error.types';
import { PrismaService } from '../prisma/prisma.service';
import { checkAvatarDataUrl } from './avatar';
import type { UpdateInterestsDto, UpdateProfileDto } from './profile.dto';
import { PROFILE_SELECT, toProfile, type ProfileDto } from './profile.mapper';

/**
 * Resolves catalogue names (skills or interests) to ids, reporting unknown and
 * duplicate entries as FastAPI-style 422 items at `['body', field, index]`.
 */
export function resolveCatalogueNames(
  names: string[],
  catalogue: Array<{ id: number; name: string }>,
  field: string,
  label: string,
): number[] {
  const byName = new Map(catalogue.map((c) => [c.name, c.id]));
  const seen = new Set<string>();
  const errors: ErrorDetailItem[] = [];
  const ids: number[] = [];
  names.forEach((name, index) => {
    const id = byName.get(name);
    if (id === undefined) errors.push({ loc: ['body', field, index], msg: `Unknown ${label}: ${name}` });
    else if (seen.has(name)) errors.push({ loc: ['body', field, index], msg: `Duplicate ${label}: ${name}` });
    else ids.push(id);
    seen.add(name);
  });
  if (errors.length) throw ApiException.validation(errors);
  return ids;
}

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  /** The authenticated student's own profile; the id always comes from the verified token. */
  async get(userId: string): Promise<ProfileDto> {
    const record = await this.prisma.user.findUnique({ where: { id: userId }, select: PROFILE_SELECT });
    if (!record?.profile) throw ApiException.notFound('Profile not found.');
    return toProfile(record);
  }

  async update(userId: string, dto: UpdateProfileDto): Promise<ProfileDto> {
    let avatar: string | null | undefined;
    if (dto.avatar === null || dto.avatar === '') {
      avatar = null;
    } else if (dto.avatar !== undefined) {
      const check = checkAvatarDataUrl(dto.avatar);
      if (!check.ok) throw ApiException.field(check.status, ['body', 'avatar'], check.message);
      avatar = dto.avatar;
    }

    await this.prisma.studentProfile.update({
      where: { userId },
      data: {
        name: dto.name,
        education: dto.education,
        bio: dto.bio,
        avatar,
        avatarColor: dto.avatarColor,
        discoverable: dto.discoverable,
      },
    });
    return this.get(userId);
  }

  /** Replaces the interest list (order preserved). Interests do not affect analyses or roadmaps. */
  async updateInterests(userId: string, dto: UpdateInterestsDto): Promise<ProfileDto> {
    const catalogue = await this.prisma.interest.findMany({ select: { id: true, name: true } });
    const ids = resolveCatalogueNames(dto.interests, catalogue, 'interests', 'interest');
    await this.prisma.$transaction([
      this.prisma.userInterest.deleteMany({ where: { userId } }),
      this.prisma.userInterest.createMany({
        data: ids.map((interestId, position) => ({ userId, interestId, position })),
      }),
    ]);
    return this.get(userId);
  }
}
