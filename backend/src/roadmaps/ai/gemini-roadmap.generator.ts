import { Logger } from '@nestjs/common';
import { ApiException } from '../../common/errors/api.exception';
import type { GeneratedRoadmapDto } from '../roadmap.dto';
import type { RoadmapGenerationContext, RoadmapGenerator } from '../roadmap-generator';
import type { AiProvider } from './ai-provider';
import { buildPrompt, buildRepairPrompt } from './prompt';
import { allowedUrlSet } from './resources';
import { AiRoadmapSchema, type AiGapItem, type AiRoadmap } from './roadmap-ai.types';

const TIMEOUT_MS = 60_000;
const TRANSIENT_RETRIES = 2; // extra tries when Gemini says "high demand" (503)
const RETRY_DELAY_MS = 2_000;

class AiTimeoutError extends Error {}

/** Temporary overload errors that are worth retrying after a short wait. */
const isTransient = (e: unknown) => /\b503\b|UNAVAILABLE|high demand|overloaded/i.test(e instanceof Error ? e.message : String(e));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const stripTags = (s: string) => s.replace(/<[^>]*>/g, '').trim();

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new AiTimeoutError('AI request timed out')), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

const UNAVAILABLE = 'The AI roadmap service is busy right now. Please try again in a moment.';

/**
 * Gemini implementation of the backend's ROADMAP_GENERATOR boundary.
 * It only produces content. The backend validates it again (GeneratedRoadmapDto),
 * checks ownership and persists it in one transaction.
 * Deliberately no @Injectable: it is built by the factory in RoadmapsModule.
 */
export class GeminiRoadmapGenerator implements RoadmapGenerator {
  private readonly logger = new Logger(GeminiRoadmapGenerator.name);

  constructor(
    private readonly provider: AiProvider,
    private readonly timeoutMs: number = TIMEOUT_MS,
    private readonly retryDelayMs: number = RETRY_DELAY_MS,
  ) {}

  async generate(context: RoadmapGenerationContext): Promise<GeneratedRoadmapDto> {
    const items: AiGapItem[] = context.analysis.items.map((i) => ({
      name: i.name,
      current: i.current,
      target: i.target,
      status: i.status as AiGapItem['status'],
    }));
    const gaps = items.filter((i) => i.status !== 'matched');
    if (gaps.length === 0) {
      throw ApiException.conflict('You already meet every requirement for this career, so there is nothing to plan.');
    }

    const prompt = buildPrompt(context.analysis.careerTitle, items);
    const allowed = allowedUrlSet(gaps.map((g) => g.name));
    let problem = '';

    // Attempt 0 = normal call. Attempt 1 = one repair retry, only if the output was invalid.
    for (let attempt = 0; attempt < 2; attempt++) {
      const text = attempt === 0 ? prompt : buildRepairPrompt(prompt, problem);
      const raw = await this.call(text);
      try {
        return this.sanitize(AiRoadmapSchema.parse(JSON.parse(raw)), allowed);
      } catch (e) {
        problem = e instanceof Error ? e.message.slice(0, 300) : 'invalid JSON';
        this.logger.warn(`Invalid AI output (attempt ${attempt + 1}): ${problem}`);
      }
    }
    throw ApiException.serviceUnavailable('The AI returned an invalid roadmap. Please try again.');
  }

  /** Calls the provider; retries briefly on temporary overload; never leaks provider details to the client. */
  private async call(text: string): Promise<string> {
    for (let t = 0; ; t++) {
      try {
        return await withTimeout(this.provider.generateJson(text), this.timeoutMs);
      } catch (e) {
        const retry = t < TRANSIENT_RETRIES && isTransient(e);
        this.logger.error(`AI provider failed${retry ? ' (retrying)' : ''}: ${e instanceof Error ? e.message : String(e)}`);
        if (!retry) throw ApiException.serviceUnavailable(UNAVAILABLE);
        await sleep(this.retryDelayMs * (t + 1));
      }
    }
  }

  /** Remove HTML and any link that is not in our allowed list. */
  private sanitize(plan: AiRoadmap, allowed: Set<string>): GeneratedRoadmapDto {
    return {
      steps: plan.steps.map((s) => ({
        title: stripTags(s.title),
        description: stripTags(s.description),
        duration: stripTags(s.duration),
        resources: s.resources.filter((r) => allowed.has(r.url)).map((r) => ({ title: stripTags(r.title), url: r.url })),
      })),
    };
  }
}
