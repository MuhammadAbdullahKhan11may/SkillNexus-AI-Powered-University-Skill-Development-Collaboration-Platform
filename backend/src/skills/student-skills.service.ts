import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/errors/api.exception';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveCatalogueNames } from '../profile/profile.service';
import { invalidateCurrentWork } from '../skill-gap/invalidation';
import type { ReplaceSkillsDto, SkillEntryDto, StudentSkillDto } from './student-skills.dto';

/**
 * The student's own skills. Any change to the set of skills or their levels
 * invalidates the current analysis and active roadmap in the same transaction
 * (approved rule E); a pure re-ordering does not.
 */
@Injectable()
export class StudentSkillsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string, client: Prisma.TransactionClient = this.prisma): Promise<StudentSkillDto[]> {
    return client.userSkill
      .findMany({ where: { userId }, orderBy: { position: 'asc' }, select: { level: true, skill: { select: { id: true, name: true } } } })
      .then((rows) => rows.map((r) => ({ skillId: r.skill.id, name: r.skill.name, level: r.level })));
  }

  /** Frontend `PUT /profile/skills`: replaces the whole list, order preserved. */
  async replace(userId: string, dto: ReplaceSkillsDto): Promise<void> {
    const catalogue = await this.prisma.skill.findMany({ select: { id: true, name: true } });
    const ids = resolveCatalogueNames(dto.skills.map((s) => s.name), catalogue, 'skills', 'skill');
    const next = new Map(ids.map((id, i) => [id, dto.skills[i].level]));

    await this.prisma.$transaction(async (tx) => {
      const current = await tx.userSkill.findMany({ where: { userId }, select: { skillId: true, level: true } });
      const changed = current.length !== next.size || current.some((s) => next.get(s.skillId) !== s.level);
      await tx.userSkill.deleteMany({ where: { userId } });
      await tx.userSkill.createMany({ data: ids.map((skillId, position) => ({ userId, skillId, position, level: next.get(skillId)! })) });
      if (changed) await invalidateCurrentWork(tx, userId);
    });
  }

  async add(userId: string, dto: SkillEntryDto): Promise<StudentSkillDto[]> {
    const skill = await this.prisma.skill.findUnique({ where: { name: dto.name }, select: { id: true } });
    if (!skill) throw ApiException.field(422, ['body', 'name'], `Unknown skill: ${dto.name}`);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.userSkill.findUnique({ where: { userId_skillId: { userId, skillId: skill.id } }, select: { level: true } });
      if (existing) throw ApiException.field(409, ['body', 'name'], `${dto.name} is already in your skills. Update its level instead.`);
      const last = await tx.userSkill.aggregate({ where: { userId }, _max: { position: true } });
      await tx.userSkill.create({ data: { userId, skillId: skill.id, level: dto.level, position: (last._max.position ?? -1) + 1 } });
      await invalidateCurrentWork(tx, userId);
      return this.list(userId, tx);
    });
  }

  async updateLevel(userId: string, skillId: number, level: number): Promise<StudentSkillDto[]> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.userSkill.findUnique({ where: { userId_skillId: { userId, skillId } }, select: { level: true } });
      if (!existing) throw ApiException.notFound('This skill is not in your profile.');
      if (existing.level !== level) {
        await tx.userSkill.update({ where: { userId_skillId: { userId, skillId } }, data: { level } });
        await invalidateCurrentWork(tx, userId);
      }
      return this.list(userId, tx);
    });
  }

  async remove(userId: string, skillId: number): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.userSkill.deleteMany({ where: { userId, skillId } });
      if (count === 0) throw ApiException.notFound('This skill is not in your profile.');
      await invalidateCurrentWork(tx, userId);
    });
  }
}
