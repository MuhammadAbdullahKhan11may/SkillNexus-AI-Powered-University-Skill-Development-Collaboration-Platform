import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/errors/api.exception';
import { pageArgs, toPage, type Page } from '../common/pagination';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CareerDto, CareerQueryDto, SkillDetailDto, SkillDto, SkillSearchQueryDto } from './catalogue.dto';

const CAREER_SELECT = {
  id: true,
  title: true,
  description: true,
  category: true,
  color: true,
  icon: true,
  requiredSkills: {
    orderBy: { position: 'asc' },
    select: { requiredLevel: true, skill: { select: { id: true, name: true } } },
  },
} satisfies Prisma.CareerSelect;

type CareerRecord = Prisma.CareerGetPayload<{ select: typeof CAREER_SELECT }>;

const toCareer = (c: CareerRecord): CareerDto => ({
  id: c.id,
  title: c.title,
  description: c.description,
  category: c.category,
  required: c.requiredSkills.map((r) => ({ skillId: r.skill.id, name: r.skill.name, level: r.requiredLevel })),
  color: c.color,
  icon: c.icon,
});

/** Read-only access to the seeded catalogue (no administration in the MVP). */
@Injectable()
export class CatalogueService {
  constructor(private readonly prisma: PrismaService) {}

  async listSkills(query: SkillSearchQueryDto): Promise<Page<SkillDto>> {
    const where: Prisma.SkillWhereInput = {
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
      ...(query.careerId ? { careerSkills: { some: { careerId: query.careerId } } } : {}),
    };
    const args = pageArgs(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.skill.findMany({ where, orderBy: { id: 'asc' }, select: { id: true, name: true }, ...args }),
      this.prisma.skill.count({ where }),
    ]);
    return toPage(items, total, args);
  }

  async getSkill(id: number): Promise<SkillDetailDto> {
    const skill = await this.prisma.skill.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        careerSkills: {
          orderBy: { career: { displayOrder: 'asc' } },
          select: { requiredLevel: true, career: { select: { id: true, title: true } } },
        },
      },
    });
    if (!skill) throw ApiException.notFound('Skill not found.');
    return {
      id: skill.id,
      name: skill.name,
      requiredBy: skill.careerSkills.map((c) => ({ careerId: c.career.id, careerTitle: c.career.title, requiredLevel: c.requiredLevel })),
    };
  }

  listInterests(): Promise<string[]> {
    return this.prisma.interest.findMany({ orderBy: { id: 'asc' }, select: { name: true } }).then((rows) => rows.map((r) => r.name));
  }

  /** All careers in their catalogue order (6 rows: a plain array, as the frontend expects). */
  async listCareers(query: CareerQueryDto = {}): Promise<CareerDto[]> {
    const careers = await this.prisma.career.findMany({
      where: {
        ...(query.category ? { category: query.category } : {}),
        ...(query.search
          ? { OR: [{ title: { contains: query.search, mode: 'insensitive' } }, { description: { contains: query.search, mode: 'insensitive' } }] }
          : {}),
      },
      orderBy: { displayOrder: 'asc' },
      select: CAREER_SELECT,
    });
    return careers.map(toCareer);
  }

  async getCareer(id: string): Promise<CareerDto> {
    const career = await this.prisma.career.findUnique({ where: { id }, select: CAREER_SELECT });
    if (!career) throw ApiException.notFound('Career not found.');
    return toCareer(career);
  }
}
