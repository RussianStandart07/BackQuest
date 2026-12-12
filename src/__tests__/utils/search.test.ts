import type { GearItem } from '@/types';
import { filterGear, filterPacks, matchesQuery, normalizeText, type GearFilters } from '@/utils/search';

const gear = (changes: Partial<GearItem>): GearItem => ({
  id: 1,
  name: 'Item',
  brand: null,
  category: 'Other',
  weightGrams: 100,
  weightClass: 'Base Weight',
  notes: null,
  photoPath: null,
  price: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...changes,
});

const items = [
  gear({ id: 1, name: 'Tent', brand: 'MSR', category: 'Shelter' }),
  gear({ id: 2, name: 'Stove', category: 'Cooking', notes: 'Used on Kriváň' }),
  gear({ id: 3, name: 'Gas', brand: 'MSR', category: 'Cooking', weightClass: 'Consumable' }),
];
const all: GearFilters = { query: '', category: 'All', weightClass: 'All' };
const ids = (filters: Partial<GearFilters>) =>
  filterGear(items, { ...all, ...filters }).map((item) => item.id);

describe('normalizeText', () => {
  it('ignores case and Slovak diacritics', () => {
    expect(normalizeText('Kriváň Ďumbier Ľ ô ŕ ä')).toBe('krivan dumbier l o r a');
  });
});

describe('matchesQuery', () => {
  it('finds a name typed without diacritics, and the other way round', () => {
    expect(matchesQuery('krivan', 'Kriváň')).toBe(true);
    expect(matchesQuery('KRIVÁŇ', 'krivan')).toBe(true);
  });

  it('needs every word, in any order and any field', () => {
    expect(matchesQuery('tent msr', 'Tent', 'MSR')).toBe(true);
    expect(matchesQuery('tent acme', 'Tent', 'MSR')).toBe(false);
  });

  it('matches everything with a blank query and skips missing fields', () => {
    expect(matchesQuery('   ', 'Tent')).toBe(true);
    expect(matchesQuery('', null)).toBe(true);
    expect(matchesQuery('null', 'Tent', null, undefined)).toBe(false);
  });

  it('does not match across two fields', () => {
    expect(matchesQuery('tentmsr', 'Tent', 'MSR')).toBe(false);
  });
});

describe('filterGear', () => {
  it('returns everything without filters', () => {
    expect(ids({})).toEqual([1, 2, 3]);
  });

  it('searches name, brand and notes', () => {
    expect(ids({ query: 'stove' })).toEqual([2]);
    expect(ids({ query: 'msr' })).toEqual([1, 3]);
    expect(ids({ query: 'krivan' })).toEqual([2]);
  });

  it('filters by category and by weight class', () => {
    expect(ids({ category: 'Cooking' })).toEqual([2, 3]);
    expect(ids({ weightClass: 'Consumable' })).toEqual([3]);
    expect(ids({ weightClass: 'Worn' })).toEqual([]);
  });

  it('applies search and both filters together', () => {
    expect(ids({ query: 'msr', category: 'Cooking' })).toEqual([3]);
    expect(ids({ query: 'msr', category: 'Cooking', weightClass: 'Base Weight' })).toEqual([]);
  });
});

describe('filterPacks', () => {
  const packs = [
    { pack: { name: 'Víkend', description: null } },
    { pack: { name: 'Alps', description: 'Summer in the Tatry' } },
  ];

  it('searches name and description', () => {
    expect(filterPacks(packs, 'vikend')).toEqual([packs[0]]);
    expect(filterPacks(packs, 'summer tatry')).toEqual([packs[1]]);
    expect(filterPacks(packs, '')).toEqual(packs);
    expect(filterPacks(packs, 'winter')).toEqual([]);
  });
});
