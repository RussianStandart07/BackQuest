import type { JournalEntry } from '@/types';

import { matchesQuery } from './search';

export type JournalKind = 'All' | 'With Photo' | 'Sidequests' | 'Standalone';

export interface JournalFilters {
  query: string;
  kind: JournalKind;
  /** null = every mountain range. */
  range: string | null;
  /** null = every pack. */
  packId: number | null;
}

/** The mountain range and region of an entry; null where it has none. */
export type EntryPlaceLookup = (entry: JournalEntry) => {
  mountainRange: string | null;
  region: string | null;
};

const KINDS: Record<JournalKind, (entry: JournalEntry) => boolean> = {
  All: () => true,
  'With Photo': (entry) => entry.photoPath !== null,
  Sidequests: (entry) => entry.sidequestId !== null,
  Standalone: (entry) => entry.sidequestId === null,
};

/** Searches title, mountain range, region and note. The order of the entries is kept. */
export function filterJournal(
  entries: JournalEntry[],
  filters: JournalFilters,
  placeOf: EntryPlaceLookup,
): JournalEntry[] {
  const { query, kind, range, packId } = filters;
  return entries.filter((entry) => {
    const { mountainRange, region } = placeOf(entry);
    return (
      KINDS[kind](entry) &&
      (range === null || mountainRange === range) &&
      (packId === null || entry.packId === packId) &&
      matchesQuery(query, entry.title, mountainRange, region, entry.note)
    );
  });
}
