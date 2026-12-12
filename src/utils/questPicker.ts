import type { Sidequest } from '@/types';

/**
 * Picks a quest whose id is not excluded. If the exclusions leave nothing (a single-quest pool
 * on reroll), the whole pool is used. Returns null only for an empty pool.
 */
export function pickRandomQuest(
  pool: readonly Sidequest[],
  excludeIds: readonly string[],
  rng: () => number = Math.random,
): Sidequest | null {
  const allowed = pool.filter((quest) => !excludeIds.includes(quest.id));
  const choices = allowed.length > 0 ? allowed : pool;
  // The clamp keeps an rng that returns exactly 1 in range.
  const index = Math.min(Math.floor(rng() * choices.length), choices.length - 1);
  return choices[index] ?? null;
}
