import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/errors/api.exception';
import type { Page } from '../common/pagination';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MATCHES_DEFAULT_LIMIT, type MatchDto, type MatchQueryDto } from './matching.dto';
import { explainMatch, initialsOf, matchScore } from './match-score';

/** Public fields only — never e-mail, bio, avatar data or account details. */
const CANDIDATE_SELECT = {
  id: true,
  profile: { select: { name: true, education: true, avatarColor: true } },
  skills: { orderBy: { position: 'asc' }, select: { skillId: true, skill: { select: { name: true } } } },
  interests: { orderBy: { position: 'asc' }, select: { interestId: true, interest: { select: { name: true } } } },
} satisfies Prisma.UserSelect;

type Candidate = Prisma.UserGetPayload<{ select: typeof CANDIDATE_SELECT }>;

/**
 * Eligible to appear in matching (approved rule H): active account,
 * discovery enabled, non-blank name and education, at least one skill.
 */
const ELIGIBLE_WHERE = (excludeUserId: string): Prisma.UserWhereInput => ({
  id: { not: excludeUserId },
  deactivatedAt: null,
  skills: { some: {} },
  profile: { discoverable: true, name: { not: '' }, education: { not: '' } },
});

interface Viewer {
  skillIds: Set<number>;
  interestIds: Set<number>;
}

/**
 * Teammate matching (independent of AI). Ranking happens in one SQL
 * aggregate over user_skills (uses the (skill_id, user_id) index); details for
 * the requested page come from one more query — no per-candidate queries.
 */
@Injectable()
export class MatchingService {
  constructor(private readonly prisma: PrismaService) {}

  /** Highest score first, then name, then id (deterministic). Only students with ≥ 1 shared skill. */
  async recommend(userId: string, query: MatchQueryDto = {}): Promise<Page<MatchDto>> {
    const limit = query.limit ?? MATCHES_DEFAULT_LIMIT;
    const offset = query.offset ?? 0;
    const viewer = await this.viewer(userId);
    const n = viewer.skillIds.size;
    if (n === 0) return { items: [], total: 0, limit, offset };

    const skillFilter = query.skill
      ? Prisma.sql`AND EXISTS (SELECT 1 FROM user_skills fs JOIN skills s ON s.id = fs.skill_id WHERE fs.user_id = us.user_id AND s.name = ${query.skill})`
      : Prisma.empty;
    const minScore = query.minScore ?? 1;
    const ranked = Prisma.sql`
      SELECT us.user_id AS user_id, p.name AS name, COUNT(*)::int AS shared,
             ROUND(COUNT(*) * 100.0 / ${n})::int AS score
      FROM user_skills us
      JOIN student_profiles p ON p.user_id = us.user_id
      JOIN users u ON u.id = us.user_id
      WHERE us.skill_id IN (SELECT skill_id FROM user_skills WHERE user_id = ${userId}::uuid)
        AND us.user_id <> ${userId}::uuid
        AND u.deactivated_at IS NULL
        AND p.discoverable
        AND btrim(p.name) <> ''
        AND btrim(p.education) <> ''
        ${skillFilter}
      GROUP BY us.user_id, p.name
      HAVING ROUND(COUNT(*) * 100.0 / ${n}) >= ${minScore}`;

    const [rows, [{ total }]] = await Promise.all([
      this.prisma.$queryRaw<Array<{ user_id: string; score: number }>>`
        SELECT user_id, score FROM (${ranked}) ranked
        ORDER BY score DESC, name ASC, user_id ASC
        LIMIT ${limit} OFFSET ${offset}`,
      this.prisma.$queryRaw<Array<{ total: number }>>`SELECT COUNT(*)::int AS total FROM (${ranked}) ranked`,
    ]);
    if (rows.length === 0) return { items: [], total, limit, offset };

    const candidates = await this.prisma.user.findMany({ where: { id: { in: rows.map((r) => r.user_id) } }, select: CANDIDATE_SELECT });
    const byId = new Map(candidates.map((c) => [c.id, c]));
    const items = rows.map((r) => this.toMatch(byId.get(r.user_id)!, viewer));
    return { items, total, limit, offset };
  }

  /** One student's match details; 404 unless they are eligible for matching (and not the caller). */
  async details(userId: string, candidateId: string): Promise<MatchDto> {
    const [viewer, candidate] = await Promise.all([
      this.viewer(userId),
      // AND keeps both id conditions (a spread would let ELIGIBLE_WHERE's `id` overwrite the requested one).
      this.prisma.user.findFirst({ where: { AND: [{ id: candidateId }, ELIGIBLE_WHERE(userId)] }, select: CANDIDATE_SELECT }),
    ]);
    if (!candidate) throw ApiException.notFound('Student not found or not available for matching.');
    return this.toMatch(candidate, viewer);
  }

  private async viewer(userId: string): Promise<Viewer> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { skills: { select: { skillId: true } }, interests: { select: { interestId: true } } },
    });
    return { skillIds: new Set(user.skills.map((s) => s.skillId)), interestIds: new Set(user.interests.map((i) => i.interestId)) };
  }

  private toMatch(c: Candidate, viewer: Viewer): MatchDto {
    const sharedSkills = c.skills.filter((s) => viewer.skillIds.has(s.skillId)).map((s) => s.skill.name);
    const sharedInterests = c.interests.filter((i) => viewer.interestIds.has(i.interestId)).map((i) => i.interest.name);
    const name = c.profile?.name ?? '';
    return {
      id: c.id,
      name,
      initials: initialsOf(name),
      education: c.profile?.education ?? '',
      skills: c.skills.map((s) => s.skill.name),
      score: matchScore(sharedSkills.length, viewer.skillIds.size),
      explanation: explainMatch(sharedSkills, viewer.skillIds.size, sharedInterests),
      color: c.profile?.avatarColor ?? 'purple',
      sharedSkills,
      sharedInterests,
    };
  }
}
