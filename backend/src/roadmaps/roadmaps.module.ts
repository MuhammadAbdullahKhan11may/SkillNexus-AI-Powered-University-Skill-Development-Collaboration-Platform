import { Logger, Module } from '@nestjs/common';
import { SkillGapModule } from '../skill-gap/skill-gap.module';
import { GeminiProvider } from './ai/gemini.provider';
import { GeminiRoadmapGenerator } from './ai/gemini-roadmap.generator';
import { ROADMAP_GENERATOR, UnavailableRoadmapGenerator, type RoadmapGenerator } from './roadmap-generator';
import { RoadmapsController } from './roadmaps.controller';
import { RoadmapsService } from './roadmaps.service';

/**
 * Phase 3.5: roadmap persistence, steps, resources and progress.
 * Phase 5: ROADMAP_GENERATOR is the Gemini implementation when GEMINI_API_KEY and
 * GEMINI_MODEL are set (optional GEMINI_FALLBACK_MODEL). Without them it stays the
 * honest 503 generator, so tests and local runs without a key keep working.
 */
function createRoadmapGenerator(): RoadmapGenerator {
  const logger = new Logger('RoadmapsModule');
  const { GEMINI_API_KEY, GEMINI_MODEL, GEMINI_FALLBACK_MODEL } = process.env;
  if (!GEMINI_API_KEY || !GEMINI_MODEL) {
    logger.warn('GEMINI_API_KEY / GEMINI_MODEL not set: AI roadmap generation will return 503.');
    return new UnavailableRoadmapGenerator();
  }
  return new GeminiRoadmapGenerator(new GeminiProvider(GEMINI_API_KEY, GEMINI_MODEL, GEMINI_FALLBACK_MODEL));
}

@Module({
  imports: [SkillGapModule],
  controllers: [RoadmapsController],
  providers: [RoadmapsService, { provide: ROADMAP_GENERATOR, useFactory: createRoadmapGenerator }],
  exports: [RoadmapsService],
})
export class RoadmapsModule {}
