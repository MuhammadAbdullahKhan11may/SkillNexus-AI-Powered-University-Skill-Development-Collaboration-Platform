import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/errors/api.exception';
import type { GapResultDto } from '../skill-gap/skill-gap.dto';
import type { GeneratedRoadmapDto } from './roadmap.dto';

/** Data the backend hands to the AI integration (owned by the AI teammate). */
export interface RoadmapGenerationContext {
  userId: string;
  analysis: GapResultDto;
  skills: Array<{ name: string; level: number }>;
  interests: string[];
}

/**
 * AI integration boundary. The AI teammate provides an implementation
 * (Gemini) and registers it for ROADMAP_GENERATOR. The backend validates the
 * returned payload and persists it; it never generates roadmap content itself.
 * Implementations should throw on failure; the backend returns a retryable 503
 * and never substitutes fallback content.
 */
export interface RoadmapGenerator {
  generate(context: RoadmapGenerationContext): Promise<GeneratedRoadmapDto>;
}

export const ROADMAP_GENERATOR = Symbol('ROADMAP_GENERATOR');

/** Default until the AI integration is connected: an honest, retryable 503. */
@Injectable()
export class UnavailableRoadmapGenerator implements RoadmapGenerator {
  generate(): Promise<GeneratedRoadmapDto> {
    return Promise.reject(ApiException.serviceUnavailable('AI roadmap generation is not available yet. Please try again later.'));
  }
}
