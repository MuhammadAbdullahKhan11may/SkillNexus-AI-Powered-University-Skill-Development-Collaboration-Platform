import { Inject, Injectable, Logger } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ApiException } from '../common/errors/api.exception';
import { pageArgs, toPage, type Page } from '../common/pagination';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProfileService } from '../profile/profile.service';
import { SkillGapService } from '../skill-gap/skill-gap.service';
import { calculateProgress } from './progress';
import { ROADMAP_GENERATOR, type RoadmapGenerator } from './roadmap-generator';
import {
  GeneratedRoadmapDto,
  type CreateRoadmapDto,
  type ResourceInputDto,
  type RoadmapDto,
  type RoadmapListQueryDto,
  type ReorderStepsDto,
  type StepDto,
  type StepInputDto,
  type UpdateResourceDto,
  type UpdateStepDto,
} from './roadmap.dto';

export const ROADMAP_SELECT = {
  id: true,
  careerTitle: true,
  source: true,
  analysisId: true,
  createdAt: true,
  archivedAt: true,
  archiveReason: true,
  analysis: { select: { careerId: true } },
  activeFor: { select: { userId: true } },
  steps: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      position: true,
      title: true,
      description: true,
      duration: true,
      completed: true,
      completedAt: true,
      resources: { orderBy: { position: 'asc' }, select: { id: true, title: true, url: true } },
    },
  },
} satisfies Prisma.RoadmapSelect;

type RoadmapRecord = Prisma.RoadmapGetPayload<{ select: typeof ROADMAP_SELECT }>;

export function toRoadmap(r: RoadmapRecord): RoadmapDto {
  const steps: StepDto[] = r.steps.map((s) => ({
    id: s.id,
    position: s.position,
    title: s.title,
    description: s.description,
    duration: s.duration,
    resources: s.resources,
    completed: s.completed,
    completedAt: s.completedAt?.toISOString() ?? null,
  }));
  return {
    id: r.id,
    careerTitle: r.careerTitle,
    steps,
    source: r.source,
    analysisId: r.analysisId,
    careerId: r.analysis.careerId,
    createdAt: r.createdAt.toISOString(),
    archivedAt: r.archivedAt?.toISOString() ?? null,
    archiveReason: r.archiveReason,
    active: r.activeFor !== null,
    progress: calculateProgress(r.steps),
  };
}

const stepCreate = (s: StepInputDto, position: number) => ({
  position,
  title: s.title,
  description: s.description,
  duration: s.duration,
  resources: { create: s.resources.map((r, i) => ({ position: i, title: r.title, url: r.url })) },
});

const READ_ONLY = 'Archived roadmaps are read-only.';

@Injectable()
export class RoadmapsService {
  private readonly logger = new Logger(RoadmapsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gaps: SkillGapService,
    private readonly profiles: ProfileService,
    @Inject(ROADMAP_GENERATOR) private readonly generator: RoadmapGenerator,
  ) {}

  // ───────────── Roadmaps ─────────────

  /**
   * Validated-payload persistence (also used for AI output). The roadmap is
   * tied to the student's current analysis and replaces the active roadmap:
   * the previous one is archived as `superseded` with its steps, resources
   * and completion history intact. Runs in one transaction under a row lock
   * on the student's profile so exactly one roadmap stays active.
   */
  async create(userId: string, dto: CreateRoadmapDto): Promise<RoadmapDto> {
    const analysis = await this.currentAnalysis(userId);
    if (dto.analysisId && dto.analysisId !== analysis.id) {
      throw ApiException.field(409, ['body', 'analysisId'], 'Roadmaps can only be created for your current skill-gap analysis.');
    }
    if (dto.careerId && dto.careerId !== analysis.careerId) {
      throw ApiException.field(422, ['body', 'careerId'], `careerId does not match the analysed career (${analysis.careerId}).`);
    }

    const id = await this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      const profile = await tx.studentProfile.findUniqueOrThrow({ where: { userId }, select: { currentAnalysisId: true } });
      if (profile.currentAnalysisId !== analysis.id) throw ApiException.conflict('Your analysis changed. Please try again.');

      const now = new Date();
      await tx.roadmap.updateMany({ where: { userId, archivedAt: null }, data: { archivedAt: now, archiveReason: 'superseded' } });
      const roadmap = await tx.roadmap.create({
        data: {
          userId,
          analysisId: analysis.id,
          careerTitle: analysis.careerTitle,
          source: dto.source,
          createdAt: now,
          steps: { create: dto.steps.map(stepCreate) },
        },
        select: { id: true },
      });
      await tx.studentProfile.update({ where: { userId }, data: { activeRoadmapId: roadmap.id } });
      return roadmap.id;
    });
    return this.getOwn(userId, id);
  }

  /** Frontend `POST /roadmaps/generate`: delegates to the AI boundary, then validates and persists. */
  async generate(userId: string): Promise<RoadmapDto> {
    const analysis = await this.gaps.latest(userId);
    if (!analysis) throw ApiException.conflict('Run a skill-gap analysis before generating a roadmap.');
    const profile = await this.profiles.get(userId);

    let output: unknown;
    try {
      output = await this.generator.generate({ userId, analysis, skills: profile.skills, interests: profile.interests });
    } catch (error) {
      if (error instanceof ApiException) throw error;
      this.logger.warn(`Roadmap generation failed: ${error instanceof Error ? error.message : String(error)}`);
      throw ApiException.serviceUnavailable('Roadmap generation failed. Please try again.');
    }

    const payload = plainToInstance(GeneratedRoadmapDto, output);
    if (typeof output !== 'object' || output === null || (await validate(payload, { whitelist: true })).length > 0) {
      this.logger.warn('Roadmap generator returned an invalid payload; nothing was saved.');
      throw ApiException.serviceUnavailable('Roadmap generation returned an invalid roadmap. Please try again.');
    }
    return this.create(userId, { source: 'ai', analysisId: analysis.id, careerId: payload.careerId, steps: payload.steps });
  }

  async active(userId: string): Promise<RoadmapDto | null> {
    const roadmap = await this.prisma.roadmap.findFirst({ where: { userId, activeFor: { isNot: null } }, select: ROADMAP_SELECT });
    return roadmap ? toRoadmap(roadmap) : null;
  }

  async list(userId: string, query: RoadmapListQueryDto): Promise<Page<RoadmapDto>> {
    const status = query.status ?? 'all';
    const where: Prisma.RoadmapWhereInput = {
      userId,
      ...(status === 'active' ? { archivedAt: null } : status === 'archived' ? { archivedAt: { not: null } } : {}),
    };
    const args = pageArgs(query);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.roadmap.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: ROADMAP_SELECT, ...args }),
      this.prisma.roadmap.count({ where }),
    ]);
    return toPage(rows.map(toRoadmap), total, args);
  }

  /** Another student's roadmap is reported as 404 so ids cannot be probed. */
  async getOwn(userId: string, id: string): Promise<RoadmapDto> {
    const roadmap = await this.prisma.roadmap.findFirst({ where: { id, userId }, select: ROADMAP_SELECT });
    if (!roadmap) throw ApiException.notFound('Roadmap not found.');
    return toRoadmap(roadmap);
  }

  /** Manual archive of the active roadmap; it stays in history with its progress. */
  async archive(userId: string, id: string): Promise<RoadmapDto> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      const roadmap = await tx.roadmap.findFirst({ where: { id, userId }, select: { archivedAt: true } });
      if (!roadmap) throw ApiException.notFound('Roadmap not found.');
      if (roadmap.archivedAt) throw ApiException.conflict('This roadmap is already archived.');
      await tx.roadmap.update({ where: { id }, data: { archivedAt: new Date(), archiveReason: 'invalidated' } });
      await tx.studentProfile.updateMany({ where: { userId, activeRoadmapId: id }, data: { activeRoadmapId: null } });
    });
    return this.getOwn(userId, id);
  }

  // ───────────── Steps ─────────────

  async steps(userId: string, roadmapId: string): Promise<StepDto[]> {
    return (await this.getOwn(userId, roadmapId)).steps;
  }

  async addStep(userId: string, roadmapId: string, dto: StepInputDto): Promise<RoadmapDto> {
    await this.prisma.$transaction(async (tx) => {
      await this.editableRoadmap(tx, userId, roadmapId);
      const last = await tx.roadmapStep.aggregate({ where: { roadmapId }, _max: { position: true } });
      await tx.roadmapStep.create({ data: { roadmapId, ...stepCreate(dto, (last._max.position ?? -1) + 1) } });
    });
    return this.getOwn(userId, roadmapId);
  }

  /** Frontend `PATCH /roadmaps/steps/:id`: completion toggle (and optional text edits). */
  async updateStep(userId: string, stepId: string, dto: UpdateStepDto): Promise<RoadmapDto> {
    const roadmapId = await this.prisma.$transaction(async (tx) => {
      const step = await this.ownedStep(tx, userId, stepId);
      const completion =
        dto.completed === undefined || dto.completed === step.completed
          ? {}
          : { completed: dto.completed, completedAt: dto.completed ? new Date() : null };
      await tx.roadmapStep.update({
        where: { id: stepId },
        data: { title: dto.title, description: dto.description, duration: dto.duration, ...completion },
      });
      return step.roadmapId;
    });
    return this.getOwn(userId, roadmapId);
  }

  /** `stepIds` must list every step of the roadmap exactly once. */
  async reorderSteps(userId: string, roadmapId: string, dto: ReorderStepsDto): Promise<RoadmapDto> {
    await this.prisma.$transaction(async (tx) => {
      await this.editableRoadmap(tx, userId, roadmapId);
      const existing = await tx.roadmapStep.findMany({ where: { roadmapId }, select: { id: true } });
      const ids = new Set(existing.map((s) => s.id));
      if (dto.stepIds.length !== ids.size || dto.stepIds.some((id) => !ids.has(id))) {
        throw ApiException.field(422, ['body', 'stepIds'], 'stepIds must list every step of this roadmap exactly once.');
      }
      // Two phases keep the (roadmap_id, position) unique index satisfied throughout.
      await tx.roadmapStep.updateMany({ where: { roadmapId }, data: { position: { increment: 1000 } } });
      for (const [position, id] of dto.stepIds.entries()) {
        await tx.roadmapStep.update({ where: { id }, data: { position } });
      }
    });
    return this.getOwn(userId, roadmapId);
  }

  // ───────────── Resources ─────────────

  async resources(userId: string, stepId: string) {
    const step = await this.prisma.roadmapStep.findFirst({
      where: { id: stepId, roadmap: { userId } },
      select: { resources: { orderBy: { position: 'asc' }, select: { id: true, title: true, url: true } } },
    });
    if (!step) throw ApiException.notFound('Step not found.');
    return step.resources;
  }

  async addResource(userId: string, stepId: string, dto: ResourceInputDto): Promise<RoadmapDto> {
    const roadmapId = await this.prisma.$transaction(async (tx) => {
      const step = await this.ownedStep(tx, userId, stepId);
      const last = await tx.roadmapResource.aggregate({ where: { stepId }, _count: true, _max: { position: true } });
      if (last._count >= 20) throw ApiException.field(422, ['body'], 'A step can have at most 20 resources.');
      await tx.roadmapResource.create({ data: { stepId, position: (last._max.position ?? -1) + 1, title: dto.title, url: dto.url } });
      return step.roadmapId;
    });
    return this.getOwn(userId, roadmapId);
  }

  async updateResource(userId: string, resourceId: string, dto: UpdateResourceDto): Promise<RoadmapDto> {
    const roadmapId = await this.prisma.$transaction(async (tx) => {
      const resource = await this.ownedResource(tx, userId, resourceId);
      await tx.roadmapResource.update({ where: { id: resourceId }, data: { title: dto.title, url: dto.url } });
      return resource.roadmapId;
    });
    return this.getOwn(userId, roadmapId);
  }

  async removeResource(userId: string, resourceId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.ownedResource(tx, userId, resourceId);
      await tx.roadmapResource.delete({ where: { id: resourceId } });
    });
  }

  // ───────────── Helpers ─────────────

  private async currentAnalysis(userId: string) {
    const profile = await this.prisma.studentProfile.findUniqueOrThrow({
      where: { userId },
      select: { currentAnalysis: { select: { id: true, careerId: true, careerTitle: true } } },
    });
    if (!profile.currentAnalysis) throw ApiException.conflict('Run a skill-gap analysis before creating a roadmap.');
    return profile.currentAnalysis;
  }

  /** Serialises roadmap replacement/archival per student (SELECT … FOR UPDATE on the profile row). */
  private async lockProfile(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.$queryRaw`SELECT user_id FROM student_profiles WHERE user_id = ${userId}::uuid FOR UPDATE`;
  }

  private async editableRoadmap(tx: Prisma.TransactionClient, userId: string, roadmapId: string): Promise<void> {
    const roadmap = await tx.roadmap.findFirst({ where: { id: roadmapId, userId }, select: { archivedAt: true } });
    if (!roadmap) throw ApiException.notFound('Roadmap not found.');
    if (roadmap.archivedAt) throw ApiException.conflict(READ_ONLY);
  }

  private async ownedStep(tx: Prisma.TransactionClient, userId: string, stepId: string) {
    const step = await tx.roadmapStep.findFirst({
      where: { id: stepId, roadmap: { userId } },
      select: { roadmapId: true, completed: true, roadmap: { select: { archivedAt: true } } },
    });
    if (!step) throw ApiException.notFound('Step not found.');
    if (step.roadmap.archivedAt) throw ApiException.conflict(READ_ONLY);
    return step;
  }

  private async ownedResource(tx: Prisma.TransactionClient, userId: string, resourceId: string) {
    const resource = await tx.roadmapResource.findFirst({
      where: { id: resourceId, step: { roadmap: { userId } } },
      select: { step: { select: { roadmapId: true, roadmap: { select: { archivedAt: true } } } } },
    });
    if (!resource) throw ApiException.notFound('Resource not found.');
    if (resource.step.roadmap.archivedAt) throw ApiException.conflict(READ_ONLY);
    return { roadmapId: resource.step.roadmapId };
  }
}
