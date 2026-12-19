import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/errors/api.exception';
import type { Page } from '../common/pagination';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveCatalogueNames } from '../profile/profile.service';
import { PROJECTS_DEFAULT_LIMIT, type CreateProjectDto, type ProjectDto, type ProjectListQueryDto, type RecommendedProjectDto } from './project.dto';

export const PROJECT_SELECT = {
  id: true,
  title: true,
  description: true,
  memberCount: true,
  createdAt: true,
  ownerId: true,
  owner: { select: { deactivatedAt: true, profile: { select: { name: true } } } },
  category: { select: { name: true } },
  skills: { orderBy: { position: 'asc' }, select: { skill: { select: { id: true, name: true } } } },
} satisfies Prisma.ProjectSelect;

type ProjectRecord = Prisma.ProjectGetPayload<{ select: typeof PROJECT_SELECT }>;

export function toProject(p: ProjectRecord): ProjectDto {
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    skills: p.skills.map((s) => s.skill.name),
    owner: p.owner.profile?.name ?? '',
    ownerId: p.ownerId,
    ownerActive: p.owner.deactivatedAt === null,
    members: p.memberCount,
    category: p.category.name,
    createdAt: p.createdAt.toISOString(),
  };
}

/** Upper bound on candidates scanned for project recommendations (newest first). */
const RECOMMENDATION_CANDIDATES = 500;

/**
 * MVP scope (approved Phase 2): create, list, view. Editing, deletion,
 * membership changes and skill changes after creation are out of scope.
 * Projects of deactivated owners stay visible with `ownerActive: false`.
 */
@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The owner is always the authenticated caller; any owner field in the body is ignored. */
  async create(userId: string, dto: CreateProjectDto): Promise<ProjectDto> {
    const [category, catalogue] = await Promise.all([
      this.prisma.interest.findUnique({ where: { name: dto.category }, select: { id: true } }),
      this.prisma.skill.findMany({ select: { id: true, name: true } }),
    ]);
    if (!category) throw ApiException.field(422, ['body', 'category'], `Unknown category: ${dto.category}`);
    const skillIds = resolveCatalogueNames(dto.skills, catalogue, 'skills', 'skill');

    const project = await this.prisma.project.create({
      data: {
        ownerId: userId,
        categoryId: category.id,
        title: dto.title,
        description: dto.description,
        skills: { create: skillIds.map((skillId, position) => ({ skillId, position })) },
      },
      select: PROJECT_SELECT,
    });
    return toProject(project);
  }

  async list(userId: string, query: ProjectListQueryDto): Promise<Page<ProjectDto>> {
    const where: Prisma.ProjectWhereInput = {
      ...(query.search
        ? { OR: [{ title: { contains: query.search, mode: 'insensitive' } }, { description: { contains: query.search, mode: 'insensitive' } }] }
        : {}),
      ...(query.skill ? { skills: { some: { skill: { name: query.skill } } } } : {}),
      ...(query.category ? { category: { name: query.category } } : {}),
      ...(query.mine ? { ownerId: userId } : {}),
    };
    const orderBy: Prisma.ProjectOrderByWithRelationInput[] =
      query.sort === 'oldest'
        ? [{ createdAt: 'asc' }, { id: 'asc' }]
        : query.sort === 'title'
          ? [{ title: 'asc' }, { id: 'asc' }]
          : [{ createdAt: 'desc' }, { id: 'desc' }];
    const take = query.limit ?? PROJECTS_DEFAULT_LIMIT;
    const skip = query.offset ?? 0;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({ where, orderBy, take, skip, select: PROJECT_SELECT }),
      this.prisma.project.count({ where }),
    ]);
    return { items: rows.map(toProject), total, limit: take, offset: skip };
  }

  /** Any authenticated student may view any project (public listing within the platform). */
  async get(id: string): Promise<ProjectDto> {
    const project = await this.prisma.project.findUnique({ where: { id }, select: PROJECT_SELECT });
    if (!project) throw ApiException.notFound('Project not found.');
    return toProject(project);
  }

  async skills(id: string): Promise<Array<{ id: number; name: string }>> {
    const project = await this.prisma.project.findUnique({ where: { id }, select: { skills: PROJECT_SELECT.skills } });
    if (!project) throw ApiException.notFound('Project not found.');
    return project.skills.map((s) => s.skill);
  }

  /**
   * Collaboration opportunities: other students' projects that need skills the
   * caller already has, ranked by the number of matching skills, then by how
   * much of the project's skill list is covered, then newest. Projects of
   * deactivated owners are excluded here (they cannot respond).
   */
  async recommended(userId: string, limit = 10): Promise<RecommendedProjectDto[]> {
    const mine = await this.prisma.userSkill.findMany({ where: { userId }, select: { skillId: true } });
    if (mine.length === 0) return [];
    const mySkills = new Set(mine.map((s) => s.skillId));

    const candidates = await this.prisma.project.findMany({
      where: { ownerId: { not: userId }, owner: { deactivatedAt: null }, skills: { some: { skillId: { in: [...mySkills] } } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: RECOMMENDATION_CANDIDATES,
      select: PROJECT_SELECT,
    });
    return candidates
      .map((p) => {
        const matchingSkills = p.skills.filter((s) => mySkills.has(s.skill.id)).map((s) => s.skill.name);
        return { ...toProject(p), matchingSkills, skillCoverage: Math.round((matchingSkills.length / p.skills.length) * 100) };
      })
      .sort((a, b) => b.matchingSkills.length - a.matchingSkills.length || b.skillCoverage - a.skillCoverage)
      .slice(0, limit);
  }
}
