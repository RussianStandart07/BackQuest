import type { GearCategory, GearItem, PackItem, WeightClass } from '@/types';
import {
  formatPackKg,
  formatPackWeight,
  sortPacks,
  summarizePack,
  validatePackInput,
} from '@/utils/packSummary';

const gear = (
  id: number,
  category: GearCategory,
  weightGrams: number,
  weightClass: WeightClass = 'Base Weight',
): GearItem => ({
  id,
  name: `Item ${id}`,
  brand: null,
  category,
  weightGrams,
  weightClass,
  notes: null,
  photoPath: null,
  price: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const row = (gearItemId: number, isPacked = false): PackItem => ({
  id: gearItemId * 10,
  packId: 1,
  gearItemId,
  isPacked,
  addedAt: '2026-01-01T00:00:00.000Z',
});

const items = [
  gear(1, 'Shelter', 1200),
  gear(2, 'Cooking', 450, 'Consumable'),
  gear(3, 'Clothing', 700, 'Worn'),
];

describe('summarizePack', () => {
  it('adds up counts and planned, packed and base grams', () => {
    const summary = summarizePack([row(1, true), row(2, true), row(3)], items);

    expect(summary).toMatchObject({
      totalCount: 3,
      packedCount: 2,
      plannedGrams: 2350,
      packedGrams: 1650,
      baseGrams: 1200,
    });
    expect(summary.rows[0]).toEqual({ ...row(1, true), gear: items[0] });
  });

  it('ignores rows whose gear does not exist', () => {
    const summary = summarizePack([row(1), row(99, true)], items);

    expect(summary.rows.map((r) => r.gearItemId)).toEqual([1]);
    expect(summary).toMatchObject({
      totalCount: 1,
      packedCount: 0,
      plannedGrams: 1200,
      packedGrams: 0,
    });
  });

  it('gives zeros and no segments for an empty pack', () => {
    expect(summarizePack([], items)).toEqual({
      rows: [],
      totalCount: 0,
      packedCount: 0,
      plannedGrams: 0,
      packedGrams: 0,
      baseGrams: 0,
      value: { total: 0, pricedCount: 0 },
      segments: [],
    });
  });

  it('has one segment per category, heaviest first, with no combined rest', () => {
    const all = [
      gear(1, 'Shelter', 100),
      gear(2, 'Sleep System', 600),
      gear(3, 'Cooking', 500),
      gear(4, 'Clothing', 300),
      gear(5, 'Electronics', 200),
      gear(6, 'Other', 50),
      gear(7, 'Clothing', 500),
      gear(8, 'Backpack', 150),
    ];

    expect(summarizePack(all.map((item) => row(item.id)), all).segments).toEqual([
      { category: 'Clothing', grams: 800 },
      { category: 'Sleep System', grams: 600 },
      { category: 'Cooking', grams: 500 },
      { category: 'Electronics', grams: 200 },
      { category: 'Backpack', grams: 150 },
      { category: 'Shelter', grams: 100 },
      { category: 'Other', grams: 50 },
    ]);
  });

  it('has no empty segments with few categories', () => {
    expect(summarizePack([row(1), row(2)], items).segments).toEqual([
      { category: 'Shelter', grams: 1200 },
      { category: 'Cooking', grams: 450 },
    ]);
  });

  it('totals the price of every item in the pack, packed or not', () => {
    const priced = [
      { ...items[0], price: 0.1 },
      { ...items[1], price: 0.2 },
      items[2],
      { ...gear(4, 'Other', 10), price: 99 }, // not in the pack
    ];

    expect(summarizePack([row(1, true), row(2), row(3), row(99)], priced).value).toEqual({
      total: 0.3,
      pricedCount: 2,
    });
  });

  it('follows a changed gear weight', () => {
    const rows = [row(1, true), row(2)];
    const heavier = [{ ...items[0], weightGrams: 2000 }, items[1]];

    expect(summarizePack(rows, heavier)).toMatchObject({
      plannedGrams: 2450,
      packedGrams: 2000,
      baseGrams: 2000,
    });
  });
});

describe('formatPackKg', () => {
  it('shows kilograms with 2 decimals', () => {
    expect(formatPackKg(0)).toBe('0.00');
    expect(formatPackKg(9570)).toBe('9.57');
    expect(formatPackKg(1005)).toBe('1.01');
  });
});

describe('validatePackInput', () => {
  it('trims the fields and turns a blank description into null', () => {
    expect(validatePackInput({ name: '  Weekend ', description: '   ' })).toEqual({
      ok: true,
      value: { name: 'Weekend', description: null },
    });
  });

  it('accepts the maximum lengths', () => {
    const values = { name: 'n'.repeat(80), description: 'd'.repeat(120) };
    expect(validatePackInput(values)).toEqual({ ok: true, value: values });
  });

  it('rejects a blank name', () => {
    expect(validatePackInput({ name: '   ', description: '' })).toEqual({
      ok: false,
      errors: { name: expect.any(String) },
    });
  });

  it('rejects an over-long name and description', () => {
    const result = validatePackInput({ name: 'n'.repeat(81), description: 'd'.repeat(121) });
    expect(result).toEqual({
      ok: false,
      errors: { name: expect.any(String), description: expect.any(String) },
    });
  });
});

describe('pack ordering', () => {
  const entry = (id: number, name: string, plannedGrams: number, createdAt: string) => ({
    pack: { id, name, description: null, notes: null, createdAt, updatedAt: createdAt },
    summary: { plannedGrams },
  });
  const entries = [
    entry(1, 'zimná', 500, '2026-01-02T00:00:00.000Z'),
    entry(2, 'Álpy', 900, '2026-01-01T00:00:00.000Z'),
    entry(3, 'beskydy', 100, '2026-01-03T00:00:00.000Z'),
    entry(4, 'alpy', 900, '2026-01-03T00:00:00.000Z'),
  ];

  it.each([
    // "Álpy" and "alpy" are equal without case and diacritics, so the id decides.
    ['alphabetical', [2, 4, 3, 1]],
    ['heaviest', [2, 4, 1, 3]],
    ['lightest', [3, 1, 2, 4]],
    ['newest', [3, 4, 1, 2]],
  ] as const)('orders %s with ties by id', (order, ids) => {
    expect(sortPacks(entries, order).map(({ pack }) => pack.id)).toEqual(ids);
    expect(entries.map(({ pack }) => pack.id)).toEqual([1, 2, 3, 4]);
  });
});

describe('formatPackWeight', () => {
  it.each([
    ['metric', '9.57', 'kg'],
    ['grams', '9,570', 'g'],
    ['imperial', '21 lb 1.6 oz', ''],
  ] as const)('splits the %s figure from its unit', (format, value, unit) => {
    expect(formatPackWeight(9570, format)).toEqual({ value, unit });
  });
});
