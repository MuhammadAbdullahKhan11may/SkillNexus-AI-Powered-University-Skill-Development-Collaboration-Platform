import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/errors/api.exception';
import { pageArgs, toPage, type Page, type PaginationQueryDto } from '../common/pagination';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { calculateGap } from './gap-calculator';
import { invalidateCurrentWork } from './invalidation';
import type { GapResultDto } from './skill-gap.dto';

export const ANALYSIS_SELECT = {
  id: true,
  careerId: true,
  careerTitle: true,
  percentage: true,
  matchedCount: true,
  totalCount: true,
  analyzedAt: true,
  invalidatedAt: true,
  currentFor: { select: { userId: true } },
  items: {
    orderBy: { position: 'asc' },
    select: { skillId: true, skillName: true, currentLevel: true, targetLevel: true, status: true },
  },
} satisfies Prisma.SkillGapAnalysisSelect;

type AnalysisRecord = Prisma.SkillGapAnalysisGetPayload<{ select: typeof ANALYSIS_SELECT }>;

export function toGapResult(a: AnalysisRecord): GapResultDto {
  return {
    id: a.id,
    careerId: a.careerId,
    careerTitle: a.careerTitle,
    percentage: a.percentage,
    matchedCount: a.matchedCount,
    totalCount: a.totalCount,
    items: a.items.map((i) => ({ skillId: i.skillId, name: i.skillName, current: i.currentLevel, target: i.targetLevel, status: i.status })),
    analyzedAt: a.analyzedAt.toISOString(),
    invalidatedAt: a.invalidatedAt?.toISOString() ?? null,
    current: a.currentFor !== null,
  };
}

@Injectable()
export class SkillGapService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Selects the career (one active career per student) and records a new,
   * immutable analysis with its items, all in one transaction.
   * - Career change: the previous analysis and active roadmap are invalidated
   *   (approved rule E) before the new analysis becomes current.
   * - Same career: the previous analysis simply stops being current and stays
   *   in history; the active roadmap is kept (it is replaced only when a new
   *   roadmap is persisted).
   */
  async analyze(userId: string, careerId: string): Promise<GapResultDto> {
    const career = await this.prisma.career.findUnique({
      where: { id: careerId },
      select: {
        id: true,
        title: true,
        requiredSkills: { orderBy: { position: 'asc' }, select: { requiredLevel: true, skill: { select: { id: true, name: true } } } },
      },
    });
    if (!career) throw ApiException.field(422, ['body', 'careerId'], `Unknown career: ${careerId}`);
    if (career.requiredSkills.length === 0) throw ApiException.conflict('This career has no required skills to analyse.');

    const id = await this.prisma.$transaction(async (tx) => {
      const profile = await tx.studentProfile.findUniqueOrThrow({ where: { userId }, select: { careerId: true } });
      if (profile.careerId !== null && profile.careerId !== career.id) await invalidateCurrentWork(tx, userId);

      const skills = await tx.userSkill.findMany({ where: { userId }, select: { skillId: true, level: true } });
      const gap = calculateGap(
        career.requiredSkills.map((r) => ({ skillId: r.skill.id, name: r.skill.name, requiredLevel: r.requiredLevel })),
        new Map(skills.map((s) => [s.skillId, s.level])),
      );
      const analysis = await tx.skillGapAnalysis.create({
        data: {
          userId,
          careerId: career.id,
          careerTitle: career.title,
          matchedCount: gap.matchedCount,
          totalCount: gap.totalCount,
          percentage: gap.percentage,
          items: { create: gap.items },
        },
        select: { id: true },
      });
      await tx.studentProfile.update({ where: { userId }, data: { careerId: career.id, currentAnalysisId: analysis.id } });
      return analysis.id;
    });
    return this.getOwn(userId, id);
  }

  /** The analysis currently in effect, or null (none yet, or invalidated by a later change). */
  async latest(userId: string): Promise<GapResultDto | null> {
    const analysis = await this.prisma.skillGapAnalysis.findFirst({ where: { userId, currentFor: { isNot: null } }, select: ANALYSIS_SELECT });
    return analysis ? toGapResult(analysis) : null;
  }

  async history(userId: string, query: PaginationQueryDto): Promise<Page<GapResultDto>> {
    const args = pageArgs(query);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.skillGapAnalysis.findMany({ where: { userId }, orderBy: [{ analyzedAt: 'desc' }, { id: 'desc' }], select: ANALYSIS_SELECT, ...args }),
      this.prisma.skillGapAnalysis.count({ where: { userId } }),
    ]);
    return toPage(rows.map(toGapResult), total, args);
  }

  /** Another student's analysis is reported as 404, not 403, so ids cannot be probed. */
  async getOwn(userId: string, id: string): Promise<GapResultDto> {
    const analysis = await this.prisma.skillGapAnalysis.findFirst({ where: { id, userId }, select: ANALYSIS_SELECT });
    if (!analysis) throw ApiException.notFound('Analysis not found.');
    return toGapResult(analysis);
  }
}
