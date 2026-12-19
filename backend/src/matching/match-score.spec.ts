import { explainMatch, initialsOf, matchScore } from './match-score';

describe('matchScore (shared skills / viewer skills × 100)', () => {
  it('follows the approved formula and rounds', () => {
    expect(matchScore(1, 3)).toBe(33);
    expect(matchScore(2, 3)).toBe(67);
    expect(matchScore(3, 3)).toBe(100);
    expect(matchScore(1, 8)).toBe(13); // 12.5 rounds up
    expect(matchScore(0, 4)).toBe(0);
  });

  it('is 0 when the viewer has no skills (no division by zero)', () => {
    expect(matchScore(0, 0)).toBe(0);
  });
});

describe('initialsOf', () => {
  it.each([
    ['Sara Ahmed', 'SA'],
    ['  muhammad  ali  khan ', 'MK'],
    ['Zoë', 'Z'],
    ['', ''],
  ])('%s → %s', (name, expected) => expect(initialsOf(name)).toBe(expected));
});

describe('explainMatch', () => {
  it('describes shared skills and, when present, shared interests', () => {
    expect(explainMatch(['React', 'SQL'], 3, [])).toBe('Shares 2 of your 3 skills: React, SQL.');
    expect(explainMatch(['React'], 1, ['Web Development'])).toBe('Shares 1 of your 1 skill: React. Also interested in Web Development.');
    expect(explainMatch([], 2, ['AI'])).toBe('No shared skills yet.');
  });
});
