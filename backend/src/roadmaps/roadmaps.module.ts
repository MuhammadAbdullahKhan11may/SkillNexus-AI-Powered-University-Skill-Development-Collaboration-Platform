import { Module } from '@nestjs/common';
import { SkillGapModule } from '../skill-gap/skill-gap.module';
import { ROADMAP_GENERATOR, UnavailableRoadmapGenerator } from './roadmap-generator';
import { RoadmapsController } from './roadmaps.controller';
import { RoadmapsService } from './roadmaps.service';

/**
 * Phase 3.5: roadmap persistence, steps, resources and progress. The AI
 * teammate replaces the ROADMAP_GENERATOR provider with the Gemini
 * implementation; nothing else changes.
 */
@Module({
  imports: [SkillGapModule],
  controllers: [RoadmapsController],
  providers: [RoadmapsService, { provide: ROADMAP_GENERATOR, useClass: UnavailableRoadmapGenerator }],
  exports: [RoadmapsService],
})
export class RoadmapsModule {}
