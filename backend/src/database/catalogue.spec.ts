import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { CAREERS, INTEREST_NAMES, SKILL_NAMES } from './catalogue';

// The frontend lives next to the backend in this repository. When the backend
// is checked out or deployed on its own, the comparison is skipped.
const frontendData = join(__dirname, '..', '..', '..', 'src', 'services', 'data.ts');
const describeIfFrontend = existsSync(frontendData) ? describe : describe.skip;

describe('catalogue', () => {
  it('has the approved sizes: 27 skills, 8 interests, 6 careers', () => {
    expect(SKILL_NAMES).toHaveLength(27);
    expect(INTEREST_NAMES).toHaveLength(8);
    expect(CAREERS).toHaveLength(6);
    expect(new Set(SKILL_NAMES).size).toBe(27);
    expect(new Set(INTEREST_NAMES).size).toBe(8);
  });

  it('only requires known skills at levels 1–5', () => {
    for (const career of CAREERS) {
      for (const { name, level } of career.required) {
        expect(SKILL_NAMES).toContain(name);
        expect(level).toBeGreaterThanOrEqual(1);
        expect(level).toBeLessThanOrEqual(5);
      }
    }
  });

  describeIfFrontend('matches the frontend catalogue exactly', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const frontend = require(frontendData) as {
      skillNames: string[];
      interests: string[];
      careers: unknown[];
    };

    it('skills', () => expect([...SKILL_NAMES]).toEqual(frontend.skillNames));
    it('interests', () => expect([...INTEREST_NAMES]).toEqual(frontend.interests));
    it('careers', () => expect(JSON.parse(JSON.stringify(CAREERS))).toEqual(frontend.careers));
  });
});
