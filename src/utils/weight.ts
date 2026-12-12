import { GEAR_CATEGORIES } from '@/constants/gear';
import type { GearCategory, GearItem, WeightClass, WeightFormat, WeightSummary } from '@/types';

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

const GRAMS_PER_OUNCE = 28.349523125;
const OUNCES_PER_POUND = 16;

/** "2 lb 3.5 oz", or "12.3 oz" under one pound. */
function formatImperial(grams: number): string {
  // Rounded as a whole number of tenths of an ounce first, so that 16.0 oz carries into a pound.
  const tenths = Math.round((grams / GRAMS_PER_OUNCE) * 10);
  const pounds = Math.floor(tenths / (OUNCES_PER_POUND * 10));
  const ounces = `${((tenths - pounds * OUNCES_PER_POUND * 10) / 10).toFixed(1)} oz`;
  return pounds === 0 ? ounces : `${groupThousands(pounds)} lb ${ounces}`;
}

/** Grams, e.g. "2,350 g"; pounds and ounces in the imperial format. */
export function formatGrams(grams: number, format: WeightFormat = 'metric'): string {
  return format === 'imperial' ? formatImperial(grams) : `${groupThousands(grams)} g`;
}

// Rounds on whole decagrams so that halves (e.g. 1,005 g) round up reliably.
function formatKg(grams: number): string {
  return `${(Math.round(grams / 10) / 100).toFixed(2)} kg`;
}

/** A total: "2,350 g (2.35 kg)" in the metric format. */
export function formatGramsAndKg(grams: number, format: WeightFormat = 'metric'): string {
  return format === 'metric'
    ? `${formatGrams(grams)} (${formatKg(grams)})`
    : formatGrams(grams, format);
}

/** Weight of a single item: in the metric format grams below 1 kg, kilograms from 1 kg. */
export function formatItemWeight(grams: number, format: WeightFormat = 'metric'): string {
  return format === 'metric' && grams >= 1000 ? formatKg(grams) : formatGrams(grams, format);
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
