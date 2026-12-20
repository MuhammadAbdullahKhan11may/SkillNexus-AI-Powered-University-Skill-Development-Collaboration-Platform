import { resourcesFor } from './resources';
import type { AiGapItem } from './roadmap-ai.types';
import { MAX_AI_STEPS } from './roadmap-ai.types';

const LEVELS = ['Not started', 'Beginner', 'Foundational', 'Intermediate', 'Advanced', 'Expert'];

/** Only skill names and levels are sent to the AI. No personal data. */
export function buildPrompt(careerTitle: string, items: AiGapItem[]): string {
  const gaps = items.filter((i) => i.status !== 'matched');
  const done = items.filter((i) => i.status === 'matched').map((i) => i.name);
  const gapLines = gaps
    .map((g) => `- ${g.name}: ${g.status}, current ${LEVELS[g.current] ?? g.current} (${g.current}/5), target ${LEVELS[g.target] ?? g.target} (${g.target}/5)`)
    .join('\n');
  const links = resourcesFor(gaps.map((g) => g.name))
    .map((r) => `- ${r.title}: ${r.url}`)
    .join('\n');

  return `You are a career mentor helping a university student become a ${careerTitle}.

Skills the student must improve (missing = not started, below = needs to level up):
${gapLines}

Skills already at target (do not create steps for these): ${done.length ? done.join(', ') : 'none'}

Create an ordered, beginner-friendly learning roadmap.
Rules:
- One step per gap skill, or combine closely related skills. Maximum ${MAX_AI_STEPS} steps.
- Order steps from foundations to advanced. Missing skills come before below-target ones when they are prerequisites.
- Each step: a short title, a 1-2 sentence description with concrete practice tasks, and a realistic duration such as "1 week" or "2 weeks".
- Resources: use ONLY links from the allowed list below, copied exactly. Maximum 3 per step. If no allowed link fits a step, use an empty resources array. Never invent URLs.
- Plain text only. No markdown, no HTML.

Allowed links:
${links || '(none)'}

Return JSON only, in the required schema.`;
}

export function buildRepairPrompt(original: string, problem: string): string {
  return `${original}

Your previous answer was rejected: ${problem}
Return corrected JSON only, strictly following the schema and rules.`;
}
