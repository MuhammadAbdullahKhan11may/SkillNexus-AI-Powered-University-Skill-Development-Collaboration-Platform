import { Module } from '@nestjs/common';
import { MatchingModule } from '../matching/matching.module';
import { ProjectsModule } from '../projects/projects.module';
import { RoadmapsModule } from '../roadmaps/roadmaps.module';
import { SkillGapModule } from '../skill-gap/skill-gap.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

/** Phase 3.8: dashboard aggregation over the existing feature modules. */
@Module({
  imports: [SkillGapModule, RoadmapsModule, ProjectsModule, MatchingModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
