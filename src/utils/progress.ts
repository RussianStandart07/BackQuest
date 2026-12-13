import type { JournalEntry, Sidequest } from '@/types';

export interface Progress {
  /** Journal entries linked to a sidequest; repeats count. */
  hikes: number;
  /** Sum of the distances of those quests, to one decimal. */
  distanceKm: number;
  /** The highest destination among them, in metres above sea level; null if no quest is known. */
  highestM: number | null;
}

/**
 * Totals over the completed sidequests; null when there are none. `findQuest` also resolves
 * deleted quests. There is no total of metres climbed: a quest only knows its destination.
 */
export function summarizeProgress(
  entries: JournalEntry[],
  findQuest: (id: string) => Sidequest | null,
): Progress | null {
  let hikes = 0;
  let distance = 0;
  let highestM: number | null = null;
  for (const { sidequestId } of entries) {
    if (sidequestId === null) continue;
    hikes += 1;
    const quest = findQuest(sidequestId);
    if (!quest) continue;
    distance += quest.distanceKm;
    highestM = Math.max(highestM ?? 0, quest.elevationM);
  }
  // Rounding also removes the error of adding decimals.
  return hikes === 0 ? null : { hikes, distanceKm: Math.round(distance * 10) / 10, highestM };
}
