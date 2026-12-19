import { calculateProgress } from './progress';

const steps = (...done: boolean[]) => done.map((completed) => ({ completed }));

describe('calculateProgress', () => {
  it('reports totals, remaining, rounded percentage and status', () => {
    expect(calculateProgress(steps(true, false, false))).toEqual({ totalSteps: 3, completedSteps: 1, remainingSteps: 2, percentage: 33, status: 'in_progress' });
    expect(calculateProgress(steps(true, true, false))).toMatchObject({ percentage: 67, status: 'in_progress' });
    expect(calculateProgress(steps(true, true))).toMatchObject({ percentage: 100, remainingSteps: 0, status: 'completed' });
    expect(calculateProgress(steps(false, false))).toMatchObject({ percentage: 0, status: 'not_started' });
  });

  it('handles a roadmap without steps', () => {
    expect(calculateProgress([])).toEqual({ totalSteps: 0, completedSteps: 0, remainingSteps: 0, percentage: 0, status: 'not_started' });
  });
});
