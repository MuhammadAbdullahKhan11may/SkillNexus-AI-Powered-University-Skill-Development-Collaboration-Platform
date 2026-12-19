import type { Prisma } from '../generated/prisma/client';

/**
 * Approved rule (Phase 2, E): changing a student's skills or selected career
 * invalidates the current analysis and the active roadmap. Nothing is deleted:
 * the analysis is stamped `invalidatedAt`, the roadmap is archived with reason
 * `invalidated`, and both stay in history. Must run inside the caller's
 * transaction together with the change that caused it.
 */
export async function invalidateCurrentWork(tx: Prisma.TransactionClient, userId: string, now = new Date()): Promise<void> {
  const profile = await tx.studentProfile.findUnique({
    where: { userId },
    select: { currentAnalysisId: true, activeRoadmapId: true },
  });
  if (!profile || (!profile.currentAnalysisId && !profile.activeRoadmapId)) return;

  if (profile.currentAnalysisId) {
    await tx.skillGapAnalysis.updateMany({
      where: { id: profile.currentAnalysisId, invalidatedAt: null },
      data: { invalidatedAt: now },
    });
  }
  if (profile.activeRoadmapId) {
    await tx.roadmap.updateMany({
      where: { id: profile.activeRoadmapId, archivedAt: null },
      data: { archivedAt: now, archiveReason: 'invalidated' },
    });
  }
  await tx.studentProfile.update({ where: { userId }, data: { currentAnalysisId: null, activeRoadmapId: null } });
}
