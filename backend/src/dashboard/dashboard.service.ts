import { Injectable } from '@nestjs/common';
import { CatalogueService } from '../catalogue/catalogue.service';
import { MatchingService } from '../matching/matching.service';
import type { ProfileDto } from '../profile/profile.mapper';
import { ProfileService } from '../profile/profile.service';
import { ProjectsService } from '../projects/projects.service';
import type { RoadmapDto } from '../roadmaps/roadmap.dto';
import { RoadmapsService } from '../roadmaps/roadmaps.service';
import type { GapResultDto } from '../skill-gap/skill-gap.dto';
import { SkillGapService } from '../skill-gap/skill-gap.service';
import type { DashboardDto, ProfileCompletionDto, RoadmapProgressSummaryDto, SkillGapSummaryDto } from './dashboard.dto';

const DASHBOARD_ITEMS = 3;

/** Profile completion: six equally weighted checks (avatar is optional and not counted). */
export function profileCompletion(profile: ProfileDto): ProfileCompletionDto {
  const checks: Array<[string, boolean]> = [
    ['name', profile.name.trim() !== ''],
    ['education', profile.education.trim() !== ''],
    ['bio', profile.bio.trim() !== ''],
    ['skills', profile.skills.length > 0],
    ['interests', profile.interests.length > 0],
    ['career', profile.careerId !== null],
  ];
  const missing = checks.filter(([, done]) => !done).map(([label]) => label);
  return { percentage: Math.round(((checks.length - missing.length) / checks.length) * 100), missing };
}

function skillGapSummary(gap: GapResultDto | null): SkillGapSummaryDto | null {
  if (!gap) return null;
  return {
    analyzedAt: gap.analyzedAt,
    matchedCount: gap.matchedCount,
    totalCount: gap.totalCount,
    needsImprovement: gap.items.filter((i) => i.status === 'below'),
    missing: gap.items.filter((i) => i.status === 'missing'),
  };
}

function roadmapSummary(roadmap: RoadmapDto | null): RoadmapProgressSummaryDto | null {
  if (!roadmap) return null;
  const recentlyCompleted = roadmap.steps
    .filter((s) => s.completedAt !== null)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
    .slice(0, DASHBOARD_ITEMS)
    .map((s) => ({ id: s.id, title: s.title, completedAt: s.completedAt! }));
  return { roadmapId: roadmap.id, careerTitle: roadmap.careerTitle, progress: roadmap.progress, recentlyCompleted };
}

/**
 * Aggregates the dashboard from the existing feature services (no duplicated
 * business logic). The independent reads run concurrently; every block has
 * an empty state (null / [] / 0) for new or incomplete profiles.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly profiles: ProfileService,
    private readonly gaps: SkillGapService,
    private readonly roadmaps: RoadmapsService,
    private readonly projects: ProjectsService,
    private readonly matching: MatchingService,
    private readonly catalogue: CatalogueService,
  ) {}

  async get(userId: string): Promise<DashboardDto> {
    const [profile, gap, roadmap, recent, owned, matches, projectRecommendations] = await Promise.all([
      this.profiles.get(userId),
      this.gaps.latest(userId),
      this.roadmaps.active(userId),
      this.projects.list(userId, { limit: DASHBOARD_ITEMS }),
      this.projects.list(userId, { mine: true, limit: DASHBOARD_ITEMS }),
      this.matching.recommend(userId, { limit: DASHBOARD_ITEMS }),
      this.projects.recommended(userId, DASHBOARD_ITEMS),
    ]);

    const careerTitle = profile.careerId ? (gap?.careerId === profile.careerId ? gap.careerTitle : (await this.catalogue.getCareer(profile.careerId)).title) : null;

    return {
      profile,
      gap,
      roadmap,
      projects: recent.items,
      matches: matches.items,
      overview: {
        profileCompletion: profileCompletion(profile),
        skillsCount: profile.skills.length,
        interestsCount: profile.interests.length,
        activeCareer: profile.careerId && careerTitle ? { id: profile.careerId, title: careerTitle } : null,
        readiness: gap?.percentage ?? null,
      },
      skillGap: skillGapSummary(gap),
      roadmapProgress: roadmapSummary(roadmap),
      ownedProjects: { count: owned.total, recent: owned.items },
      projectRecommendations,
    };
  }
}
