import { GEAR_CATEGORIES, WEIGHT_CLASSES } from '@/constants/gear';
import type { GearCategory, GearItem, WeightClass } from '@/types';
import {
  computeWeightSummary,
  countByCategory,
  formatGrams,
  formatGramsAndKg,
  formatItemWeight,
  gramsToKg,
} from '@/utils/weight';

let nextId = 1;
function item(weightGrams: number, weightClass: WeightClass, category: GearCategory): GearItem {
  return {
    id: nextId++,
    name: 'Item',
    brand: null,
    category,
    weightGrams,
    weightClass,
    notes: null,
    photoPath: null,
  price: null,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  };
}

describe('computeWeightSummary', () => {
  it('returns all zeros for an empty list', () => {
    const summary = computeWeightSummary([]);
    expect(summary).toMatchObject({ base: 0, consumable: 0, worn: 0, total: 0 });
    for (const category of GEAR_CATEGORIES) {
      for (const weightClass of WEIGHT_CLASSES) {
        expect(summary.byCategory[category][weightClass]).toBe(0);
      }
    }
  });

  it('sums mixed classes and categories', () => {
    const summary = computeWeightSummary([
      item(900, 'Base Weight', 'Shelter'),
      item(600, 'Base Weight', 'Sleep System'),
      item(100, 'Base Weight', 'Shelter'),
      item(450, 'Consumable', 'Cooking'),
      item(300, 'Worn', 'Clothing'),
    ]);
    expect(summary).toMatchObject({ base: 1600, consumable: 450, worn: 300, total: 2350 });
    expect(summary.byCategory.Shelter['Base Weight']).toBe(1000);
    expect(summary.byCategory.Cooking.Consumable).toBe(450);
    expect(summary.byCategory.Clothing.Worn).toBe(300);
    expect(summary.byCategory.Clothing['Base Weight']).toBe(0);
  });

  it('has every category and class key', () => {
    const { byCategory } = computeWeightSummary([item(1, 'Worn', 'Other')]);
    expect(Object.keys(byCategory)).toEqual([...GEAR_CATEGORIES]);
    for (const category of GEAR_CATEGORIES) {
      expect(Object.keys(byCategory[category])).toEqual([...WEIGHT_CLASSES]);
    }
  });

  it('stays exact for large sums', () => {
    const items = Array.from({ length: 1000 }, () => item(99_999, 'Base Weight', 'Other'));
    expect(computeWeightSummary(items).total).toBe(99_999_000);
  });
});

describe('weight formatting', () => {
  it('converts grams to kilograms, shown with 2 decimals', () => {
    expect(gramsToKg(1)).toBe(0.001);
    expect(formatGramsAndKg(1)).toBe('1 g (0.00 kg)');
  });

  it('formats grams', () => {
    expect(formatGrams(0)).toBe('0 g');
    expect(formatGrams(850)).toBe('850 g');
    expect(formatGrams(1_234_567)).toBe('1,234,567 g');
  });

  it('formats grams and kilograms', () => {
    expect(formatGramsAndKg(2350)).toBe('2,350 g (2.35 kg)');
    expect(formatGramsAndKg(1005)).toBe('1,005 g (1.01 kg)');
  });
});

describe('formatItemWeight', () => {
  it('shows grams below 1 kg and kilograms from 1 kg', () => {
    expect(formatItemWeight(954)).toBe('954 g');
    expect(formatItemWeight(999)).toBe('999 g');
    expect(formatItemWeight(1000)).toBe('1.00 kg');
    expect(formatItemWeight(1170)).toBe('1.17 kg');
  });
});

describe('countByCategory', () => {
  it('counts items per category, including empty categories', () => {
    expect(
      countByCategory([
        item(1, 'Worn', 'Clothing'),
        item(1, 'Base Weight', 'Clothing'),
        item(1, 'Consumable', 'Cooking'),
      ]),
    ).toEqual({
      Shelter: 0,
      'Sleep System': 0,
      Cooking: 1,
      Clothing: 2,
      Electronics: 0,
      Backpack: 0,
      Other: 0,
    });
  });
});

describe('weight formats', () => {
  it.each([
    ['metric', '2,350 g', '2,350 g (2.35 kg)', '2.35 kg'],
    ['grams', '2,350 g', '2,350 g', '2,350 g'],
    ['imperial', '5 lb 2.9 oz', '5 lb 2.9 oz', '5 lb 2.9 oz'],
  ] as const)('formats 2,350 g as %s', (format, grams, total, item) => {
    expect(formatGrams(2350, format)).toBe(grams);
    expect(formatGramsAndKg(2350, format)).toBe(total);
    expect(formatItemWeight(2350, format)).toBe(item);
  });

  it.each([
    [0, '0.0 oz'],
    [1, '0.0 oz'],
    [349, '12.3 oz'],
    [452, '15.9 oz'],
    // 15.98 oz rounds to 16.0, which is one pound.
    [453, '1 lb 0.0 oz'],
    [454, '1 lb 0.0 oz'],
    [1006, '2 lb 3.5 oz'],
    // 31.98 oz carries into the second pound.
    [906.6, '2 lb 0.0 oz'],
    [1_000_000, '2,204 lb 10.0 oz'],
  ])('formats %p g in pounds and ounces as %p', (grams, text) => {
    expect(formatItemWeight(grams, 'imperial')).toBe(text);
  });
});
