import type { QuestDifficulty, QuestRegion, QuestTheme, Sidequest } from '@/types';

import entries from './sidequests.json';

// Records, so that the compiler rejects a list that drifts from the union.
const THEMES: Record<QuestTheme, true> = {
  Nature: true,
  Photography: true,
  Mindfulness: true,
  Fitness: true,
  Exploration: true,
  'Camp Life': true,
};
const DIFFICULTIES: Record<QuestDifficulty, true> = { Easy: true, Medium: true, Hard: true };
const REGIONS: Record<QuestRegion, true> = {
  'Western & Central': true,
  'Eastern & Southern': true,
  'Higher Ranges': true,
};

const isText = (value: unknown) => typeof value === 'string' && value.trim() !== '';
const isOneOf = (values: object, value: unknown) =>
  typeof value === 'string' && Object.hasOwn(values, value);
const isPositive = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

export function isSidequest(value: unknown): value is Sidequest {
  if (typeof value !== 'object' || value === null) return false;
  const quest = value as Record<keyof Sidequest, unknown>;
  return (
    isText(quest.id) &&
    isText(quest.title) &&
    isText(quest.description) &&
    isOneOf(THEMES, quest.theme) &&
    isOneOf(DIFFICULTIES, quest.difficulty) &&
    isText(quest.place) &&
    isText(quest.mountainRange) &&
    isOneOf(REGIONS, quest.region) &&
    isPositive(quest.elevationM) &&
    Number.isInteger(quest.elevationM) &&
    isPositive(quest.distanceKm) &&
    (quest.days === 1 || quest.days === 2 || quest.days === 3) &&
    (quest.note === null || isText(quest.note))
  );
}

/** Throws on the first malformed entry. */
export function parseSidequests(data: unknown): Sidequest[] {
  if (!Array.isArray(data)) {
    throw new Error('The sidequest pool is not a list.');
  }
  return data.map((entry, index) => {
    if (!isSidequest(entry)) {
      throw new Error(`Sidequest entry ${index} is malformed.`);
    }
    return entry;
  });
}

export const SIDEQUEST_POOL: Sidequest[] = parseSidequests(entries);
