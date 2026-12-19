import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { AppConfigModule } from './config/app-config.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthModule } from './health/health.module';
import { MatchingModule } from './matching/matching.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProjectsModule } from './projects/projects.module';
import { RoadmapsModule } from './roadmaps/roadmaps.module';
import { SkillGapModule } from './skill-gap/skill-gap.module';

@Module({
  imports: [AppConfigModule, PrismaModule, HealthModule, AuthModule, SkillGapModule, RoadmapsModule, ProjectsModule, MatchingModule, DashboardModule],
})
export class AppModule {}
