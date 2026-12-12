import { GEAR_CATEGORIES } from '@/constants/gear';
import type { GearCategory, GearItem, WeightClass, WeightSummary } from '@/types';

function emptyByCategory(): WeightSummary['byCategory'] {
  return Object.fromEntries(
    GEAR_CATEGORIES.map((category) => [
      category,
      { 'Base Weight': 0, Consumable: 0, Worn: 0 } satisfies Record<WeightClass, number>,
    ]),
  ) as Record<GearCategory, Record<WeightClass, number>>;
}

export function computeWeightSummary(items: GearItem[]): WeightSummary {
  const totals: Record<WeightClass, number> = { 'Base Weight': 0, Consumable: 0, Worn: 0 };
  const byCategory = emptyByCategory();

  for (const { category, weightClass, weightGrams } of items) {
    totals[weightClass] += weightGrams;
    byCategory[category][weightClass] += weightGrams;
  }

  return {
    base: totals['Base Weight'],
    consumable: totals.Consumable,
    worn: totals.Worn,
    total: totals['Base Weight'] + totals.Consumable + totals.Worn,
    byCategory,
  };
}

/** Exact conversion; rounding to 2 decimals is applied only for display. */
export function gramsToKg(grams: number): number {
  return grams / 1000;
}

function groupThousands(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatGrams(grams: number): string {
  return `${groupThousands(grams)} g`;
}

// Rounds on whole decagrams so that halves (e.g. 1,005 g) round up reliably.
function formatKg(grams: number): string {
  return `${(Math.round(grams / 10) / 100).toFixed(2)} kg`;
}

export function formatGramsAndKg(grams: number): string {
  return `${formatGrams(grams)} (${formatKg(grams)})`;
}

/** Weight of a single item: grams below 1 kg, kilograms from 1 kg. */
export function formatItemWeight(grams: number): string {
  return grams < 1000 ? formatGrams(grams) : formatKg(grams);
}

/** Number of items per category; every category is present. */
export function countByCategory(items: GearItem[]): Record<GearCategory, number> {
  const counts = Object.fromEntries(GEAR_CATEGORIES.map((category) => [category, 0])) as Record<
    GearCategory,
    number
  >;
  for (const { category } of items) {
    counts[category] += 1;
  }
  return counts;
}
