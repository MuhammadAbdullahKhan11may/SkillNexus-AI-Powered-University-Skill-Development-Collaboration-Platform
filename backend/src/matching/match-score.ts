/**
 * Approved matching formula (Phase 2, H — shared skills only):
 *
 *   score = round(shared skills / skills of the requesting student × 100)
 *
 * Proficiency levels, education and interests do not affect the score.
 * A requesting student with no skills has no matches (score 0).
 */
export function matchScore(sharedCount: number, viewerSkillCount: number): number {
  if (viewerSkillCount <= 0) return 0;
  return Math.round((sharedCount / viewerSkillCount) * 100);
}

/** Up to two initials: first letters of the first and last words of the name. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = [...words[0]][0] ?? '';
  const last = words.length > 1 ? ([...words[words.length - 1]][0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** A deterministic one-line explanation built only from the matching data. */
export function explainMatch(sharedSkills: string[], viewerSkillCount: number, sharedInterests: string[]): string {
  if (sharedSkills.length === 0) return 'No shared skills yet.';
  const skillNoun = viewerSkillCount === 1 ? 'skill' : 'skills';
  let text = `Shares ${sharedSkills.length} of your ${viewerSkillCount} ${skillNoun}: ${sharedSkills.join(', ')}.`;
  if (sharedInterests.length > 0) text += ` Also interested in ${sharedInterests.join(', ')}.`;
  return text;
}
