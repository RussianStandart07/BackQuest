import { GEAR_CATEGORIES } from '@/constants/gear';
import { MAX_DESCRIPTION_LENGTH, MAX_NAME_LENGTH } from '@/constants/limits';
import type {
  CategorySegment,
  GearItem,
  PackInput,
  PackItem,
  Pack,
  PackLoadoutRow,
  PackOrder,
  PackSummary,
  WeightFormat,
} from '@/types';

import { sumPrices } from './price';
import { normalizeText } from './search';
import { formatGrams } from './weight';

/** Heaviest categories first; ties keep the order of GEAR_CATEGORIES. */
export function categorySegments(gearItems: GearItem[]): CategorySegment[] {
  return GEAR_CATEGORIES.map((category) => ({
    category,
    grams: gearItems.reduce(
      (sum, gear) => (gear.category === category ? sum + gear.weightGrams : sum),
      0,
    ),
  }))
    .filter((segment) => segment.grams > 0)
    .sort((a, b) => b.grams - a.grams);
}

/**
 * Joins the membership rows of one pack with the gear they refer to and adds up the weights.
 * Rows whose gear does not exist are ignored. The order of the rows is kept.
 */
export function summarizePack(rows: PackItem[], gearItems: GearItem[]): PackSummary {
  const gearById = new Map(gearItems.map((gear) => [gear.id, gear]));
  const joined = rows.flatMap((row) => {
    const gear = gearById.get(row.gearItemId);
    return gear ? [{ ...row, gear }] : [];
  });

  const sum = (list: PackLoadoutRow[]) =>
    list.reduce((total, { gear }) => total + gear.weightGrams, 0);
  const packed = joined.filter((row) => row.isPacked);

  return {
    rows: joined,
    totalCount: joined.length,
    packedCount: packed.length,
    plannedGrams: sum(joined),
    packedGrams: sum(packed),
    baseGrams: sum(joined.filter((row) => row.gear.weightClass === 'Base Weight')),
    value: sumPrices(joined.map((row) => row.gear)),
    segments: categorySegments(joined.map((row) => row.gear)),
  };
}

/** Kilograms with 2 decimals and no unit, as shown on pack cards, e.g. "9.57". */
export function formatPackKg(grams: number): string {
  // Rounds on whole decagrams so that halves (e.g. 1,005 g) round up reliably.
  return (Math.round(grams / 10) / 100).toFixed(2);
}

/** The large figure of a pack card with its unit; the imperial figure carries its own units. */
export function formatPackWeight(
  grams: number,
  format: WeightFormat,
): { value: string; unit: string } {
  if (format === 'metric') return { value: formatPackKg(grams), unit: 'kg' };
  if (format === 'grams') return { value: formatGrams(grams).replace(' g', ''), unit: 'g' };
  return { value: formatGrams(grams, format), unit: '' };
}

/** A sorted copy for My Packs; equal packs are ordered by id. */
export function sortPacks<T extends { pack: Pack; summary: Pick<PackSummary, 'plannedGrams'> }>(
  entries: T[],
  order: PackOrder,
): T[] {
  const compare: Record<PackOrder, (a: T, b: T) => number> = {
    alphabetical: (a, b) => normalizeText(a.pack.name).localeCompare(normalizeText(b.pack.name)),
    heaviest: (a, b) => b.summary.plannedGrams - a.summary.plannedGrams,
    lightest: (a, b) => a.summary.plannedGrams - b.summary.plannedGrams,
    newest: (a, b) => b.pack.createdAt.localeCompare(a.pack.createdAt),
  };
  return [...entries].sort((a, b) => compare[order](a, b) || a.pack.id - b.pack.id);
}

const COPY_SUFFIX = ' (Copy)';

/** "<name> (Copy)", with the name shortened so that the result is a valid pack name. */
export function copyName(name: string): string {
  const kept = name
    .slice(0, MAX_NAME_LENGTH - COPY_SUFFIX.length)
    // A cut through a two-unit character would leave half of it behind.
    .replace(/[\ud800-\udbff]$/, '')
    .trimEnd();
  return `${kept}${COPY_SUFFIX}`;
}

export interface PackFormValues {
  name: string;
  description: string;
}
export type PackFormErrors = Partial<Record<keyof PackFormValues, string>>;
export type PackValidationResult =
  | { ok: true; value: PackInput }
  | { ok: false; errors: PackFormErrors };

export function validatePackInput(values: PackFormValues): PackValidationResult {
  const errors: PackFormErrors = {};

  const name = values.name.trim();
  if (name.length === 0) {
    errors.name = 'Name is required.';
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.name = `Name must be at most ${MAX_NAME_LENGTH} characters.`;
  }

  const description = values.description.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { name, description: description || null } };
}
