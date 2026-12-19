import { ApiProperty } from '@nestjs/swagger';
import { MatchDto } from '../matching/matching.dto';
import { ProfileDto } from '../profile/profile.mapper';
import { ProjectDto, RecommendedProjectDto } from '../projects/project.dto';
import { ProgressDto, RoadmapDto } from '../roadmaps/roadmap.dto';
import { GapItemDto, GapResultDto } from '../skill-gap/skill-gap.dto';

export class ProfileCompletionDto {
  @ApiProperty({ minimum: 0, maximum: 100, description: 'round(completed checks / 6 × 100)' })
  percentage: number;
  @ApiProperty({ type: [String], example: ['education', 'interests'], description: 'Checks still open: name, education, bio, skills, interests, career' })
  missing: string[];
}

export class ActiveCareerDto {
  @ApiProperty()
  id: string;
  @ApiProperty()
  title: string;
}

export class OverviewDto {
  @ApiProperty({ type: ProfileCompletionDto })
  profileCompletion: ProfileCompletionDto;
  @ApiProperty()
  skillsCount: number;
  @ApiProperty()
  interestsCount: number;
  @ApiProperty({ type: ActiveCareerDto, nullable: true })
  activeCareer: ActiveCareerDto | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Readiness of the current analysis' })
  readiness: number | null;
}

export class SkillGapSummaryDto {
  @ApiProperty()
  analyzedAt: string;
  @ApiProperty()
  matchedCount: number;
  @ApiProperty()
  totalCount: number;
  @ApiProperty({ type: [GapItemDto], description: 'Items with status "below"' })
  needsImprovement: GapItemDto[];
  @ApiProperty({ type: [GapItemDto], description: 'Items with status "missing"' })
  missing: GapItemDto[];
}

export class CompletedStepDto {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  title: string;
  @ApiProperty()
  completedAt: string;
}

export class RoadmapProgressSummaryDto {
  @ApiProperty({ format: 'uuid' })
  roadmapId: string;
  @ApiProperty()
  careerTitle: string;
  @ApiProperty({ type: ProgressDto })
  progress: ProgressDto;
  @ApiProperty({ type: [CompletedStepDto], description: 'Up to 3 most recently completed steps' })
  recentlyCompleted: CompletedStepDto[];
}

export class OwnedProjectsDto {
  @ApiProperty()
  count: number;
  @ApiProperty({ type: [ProjectDto], description: 'Up to 3 newest owned projects' })
  recent: ProjectDto[];
}

/**
 * The five original fields are the frontend `Dashboard` contract
 * (src/types/index.ts) and are unchanged; the rest are additive summaries.
 */
export class DashboardDto {
  @ApiProperty({ type: ProfileDto })
  profile: ProfileDto;
  @ApiProperty({ type: GapResultDto, nullable: true })
  gap: GapResultDto | null;
  @ApiProperty({ type: RoadmapDto, nullable: true })
  roadmap: RoadmapDto | null;
  @ApiProperty({ type: [ProjectDto], description: '3 newest projects on the platform' })
  projects: ProjectDto[];
  @ApiProperty({ type: [MatchDto], description: 'Top 3 teammate matches' })
  matches: MatchDto[];

  @ApiProperty({ type: OverviewDto })
  overview: OverviewDto;
  @ApiProperty({ type: SkillGapSummaryDto, nullable: true })
  skillGap: SkillGapSummaryDto | null;
  @ApiProperty({ type: RoadmapProgressSummaryDto, nullable: true })
  roadmapProgress: RoadmapProgressSummaryDto | null;
  @ApiProperty({ type: OwnedProjectsDto })
  ownedProjects: OwnedProjectsDto;
  @ApiProperty({ type: [RecommendedProjectDto], description: 'Top 3 collaboration opportunities' })
  projectRecommendations: RecommendedProjectDto[];
}
