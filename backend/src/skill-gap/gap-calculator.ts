import type { GapStatus } from '../generated/prisma/client';

export interface RequiredSkill {
  skillId: number;
  name: string;
  requiredLevel: number;
}

export interface GapItemResult {
  position: number;
  skillId: number;
  skillName: string;
  currentLevel: number;
  targetLevel: number;
  status: GapStatus;
}

export interface GapCalculation {
  items: GapItemResult[];
  matchedCount: number;
  totalCount: number;
  percentage: number;
}

/**
 * Approved skill-gap rules (Phase 2, E), one item per required skill in the
 * career's order:
 *   matched — current level ≥ required level
 *   below   — 0 < current level < required level
 *   missing — the student does not have the skill (current level 0)
 * Readiness = round(matched / total × 100), an integer 0–100.
 */
export function calculateGap(required: RequiredSkill[], studentLevels: ReadonlyMap<number, number>): GapCalculation {
  if (required.length === 0) throw new Error('A career must require at least one skill.');
  const items = required.map((r, position): GapItemResult => {
    const currentLevel = studentLevels.get(r.skillId) ?? 0;
    const status: GapStatus = currentLevel >= r.requiredLevel ? 'matched' : currentLevel > 0 ? 'below' : 'missing';
    return { position, skillId: r.skillId, skillName: r.name, currentLevel, targetLevel: r.requiredLevel, status };
  });
  const matchedCount = items.filter((i) => i.status === 'matched').length;
  return { items, matchedCount, totalCount: items.length, percentage: Math.round((matchedCount / items.length) * 100) };
}
