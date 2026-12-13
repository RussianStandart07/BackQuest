import type {
  CustomSidequest,
  JournalEntry,
  QuestDifficulty,
  QuestRegion,
  QuestTheme,
  Sidequest,
} from '@/types';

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

const QUESTS_BY_ID = new Map(SIDEQUEST_POOL.map((quest) => [quest.id, quest]));
const REGION_BY_RANGE = new Map(
  SIDEQUEST_POOL.map((quest) => [quest.mountainRange, quest.region]),
);

/** Every mountain range of the catalog, alphabetically. */
export const MOUNTAIN_RANGES: string[] = [...REGION_BY_RANGE.keys()].sort((a, b) =>
  a.localeCompare(b),
);

/** The region of a catalog range; null for any other range. */
export function regionOfRange(mountainRange: string): QuestRegion | null {
  return REGION_BY_RANGE.get(mountainRange) ?? null;
}

/**
 * The quest of an id, bundled or custom. `custom` holds every custom quest, deleted ones too, so
 * that what refers to a deleted quest keeps its details.
 */
export function questById(id: string, custom: readonly CustomSidequest[] = []): Sidequest | null {
  return QUESTS_BY_ID.get(id) ?? custom.find((quest) => quest.id === id) ?? null;
}

/** The quests that can be generated or picked: deleted custom ones are left out. */
export function offeredQuests(custom: readonly CustomSidequest[]): Sidequest[] {
  return [...SIDEQUEST_POOL, ...custom.filter((quest) => quest.deletedAt === null)];
}

/** A linked entry takes the place of its quest; a standalone one has its own mountain range. */
export function entryPlace(
  { sidequestId, mountainRange }: JournalEntry,
  custom: readonly CustomSidequest[] = [],
) {
  if (sidequestId !== null) {
    const quest = questById(sidequestId, custom);
    return { mountainRange: quest?.mountainRange ?? null, region: quest?.region ?? null };
  }
  return {
    mountainRange,
    region: mountainRange === null ? null : regionOfRange(mountainRange),
  };
}
