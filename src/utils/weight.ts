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

export function formatGramsAndKg(grams: number): string {
  // Round on whole decagrams so that halves (e.g. 1,005 g) round up reliably.
  const kg = (Math.round(grams / 10) / 100).toFixed(2);
  return `${formatGrams(grams)} (${kg} kg)`;
}
