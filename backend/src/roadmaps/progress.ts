export type ProgressStatus = 'not_started' | 'in_progress' | 'completed';

export interface RoadmapProgress {
  totalSteps: number;
  completedSteps: number;
  remainingSteps: number;
  /** round(completed / total × 100); 0 for a roadmap without steps. */
  percentage: number;
  status: ProgressStatus;
}

/** Derived from the stored step rows on every read, so it can never drift from the database. */
export function calculateProgress(steps: ReadonlyArray<{ completed: boolean }>): RoadmapProgress {
  const totalSteps = steps.length;
  const completedSteps = steps.filter((s) => s.completed).length;
  const percentage = totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100);
  const status: ProgressStatus =
    completedSteps === 0 ? 'not_started' : completedSteps === totalSteps ? 'completed' : 'in_progress';
  return { totalSteps, completedSteps, remainingSteps: totalSteps - completedSteps, percentage, status };
}
