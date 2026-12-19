import { calculateGap, type RequiredSkill } from './gap-calculator';

const required: RequiredSkill[] = [
  { skillId: 1, name: 'Python', requiredLevel: 4 },
  { skillId: 2, name: 'SQL', requiredLevel: 3 },
  { skillId: 3, name: 'Statistics', requiredLevel: 4 },
];

describe('calculateGap', () => {
  it('classifies matched (≥ target), below (0 < current < target) and missing (0)', () => {
    const result = calculateGap(required, new Map([[1, 5], [2, 2]]));
    expect(result.items.map((i) => [i.skillName, i.currentLevel, i.targetLevel, i.status])).toEqual([
      ['Python', 5, 4, 'matched'],
      ['SQL', 2, 3, 'below'],
      ['Statistics', 0, 4, 'missing'],
    ]);
    expect(result).toMatchObject({ matchedCount: 1, totalCount: 3, percentage: 33 });
  });

  it('treats exactly-the-target as matched and rounds readiness', () => {
    expect(calculateGap(required, new Map([[1, 4], [2, 3]])).percentage).toBe(67);
    expect(calculateGap(required, new Map([[1, 4], [2, 3], [3, 4]])).percentage).toBe(100);
    expect(calculateGap(required, new Map()).percentage).toBe(0);
  });

  it('keeps the career order as item positions and ignores unrelated student skills', () => {
    const result = calculateGap(required, new Map([[99, 5]]));
    expect(result.items.map((i) => i.position)).toEqual([0, 1, 2]);
    expect(result.items.every((i) => i.status === 'missing')).toBe(true);
  });

  it('refuses a career without requirements (would divide by zero)', () => {
    expect(() => calculateGap([], new Map())).toThrow();
  });
});
