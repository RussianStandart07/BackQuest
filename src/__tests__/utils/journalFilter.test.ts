import { entryPlace, MOUNTAIN_RANGES } from '@/data/sidequests';
import type { JournalEntry } from '@/types';
import { filterJournal, type JournalFilters } from '@/utils/journalFilter';

const entry = (changes: Partial<JournalEntry>): JournalEntry => ({
  id: 1,
  sidequestId: null,
  title: 'Entry',
  questDescription: null,
  mountainRange: null,
  packId: null,
  photoPath: null,
  completedAt: '2026-07-01T10:00:00.000Z',
  latitude: null,
  longitude: null,
  note: null,
  ...changes,
});

const entries = [
  // q-025 is Kriváň: Vysoké Tatry, Higher Ranges.
  entry({ id: 1, sidequestId: 'q-025', title: 'Slovak Symbol', photoPath: 'journal/a.jpg' }),
  entry({ id: 2, title: 'Evening walk', mountainRange: 'Malé Karpaty', packId: 7 }),
  entry({ id: 3, title: 'Rainy day', note: 'Wet boots', photoPath: 'journal/b.jpg', packId: 7 }),
];
const all: JournalFilters = { query: '', kind: 'All', range: null, packId: null };
const ids = (filters: Partial<JournalFilters>) =>
  filterJournal(entries, { ...all, ...filters }, entryPlace).map((item) => item.id);

describe('filterJournal', () => {
  it('returns everything in the given order without filters', () => {
    expect(ids({})).toEqual([1, 2, 3]);
  });

  it('searches title, range, region and note without diacritics', () => {
    expect(ids({ query: 'symbol' })).toEqual([1]);
    expect(ids({ query: 'vysoke tatry' })).toEqual([1]);
    expect(ids({ query: 'higher' })).toEqual([1]);
    expect(ids({ query: 'male karpaty' })).toEqual([2]);
    expect(ids({ query: 'boots wet' })).toEqual([3]);
  });

  it('filters by kind', () => {
    expect(ids({ kind: 'With Photo' })).toEqual([1, 3]);
    expect(ids({ kind: 'Sidequests' })).toEqual([1]);
    expect(ids({ kind: 'Standalone' })).toEqual([2, 3]);
  });

  it('filters by mountain range, also the one of a linked quest, and by pack', () => {
    expect(ids({ range: 'Vysoké Tatry' })).toEqual([1]);
    expect(ids({ range: 'Malé Karpaty' })).toEqual([2]);
    expect(ids({ packId: 7 })).toEqual([2, 3]);
  });

  it('applies each filter together with the search', () => {
    expect(ids({ query: 'a', kind: 'Standalone' })).toEqual([2, 3]);
    expect(ids({ query: 'walk', packId: 7 })).toEqual([2]);
    expect(ids({ query: 'walk', range: 'Malé Karpaty' })).toEqual([2]);
    expect(ids({ kind: 'With Photo', packId: 7 })).toEqual([3]);
  });

  it('can end up empty', () => {
    expect(ids({ query: 'walk', kind: 'Sidequests' })).toEqual([]);
    expect(ids({ range: 'Tribeč' })).toEqual([]);
  });
});

describe('entryPlace', () => {
  it('has no place for an unknown quest or a standalone entry without a range', () => {
    const none = { mountainRange: null, region: null };
    expect(entryPlace(entry({ sidequestId: 'q-999' }))).toEqual(none);
    expect(entryPlace(entry({}))).toEqual(none);
  });

  it('offers each mountain range of the catalog once', () => {
    expect(new Set(MOUNTAIN_RANGES).size).toBe(MOUNTAIN_RANGES.length);
    expect(MOUNTAIN_RANGES).toContain('Malá Fatra');
  });
});
