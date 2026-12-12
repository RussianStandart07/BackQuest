import { GEAR_CATEGORIES } from '@/constants/gear';
import { MAX_DESCRIPTION_LENGTH, MAX_NAME_LENGTH } from '@/constants/limits';
import type {
  CategorySegment,
  GearItem,
  PackInput,
  PackItem,
  PackLoadoutRow,
  PackSummary,
} from '@/types';

/** Categories with their own segment in the bar; all others are combined into one. */
const TOP_SEGMENTS = 4;

/** Heaviest categories first; ties keep the order of GEAR_CATEGORIES. */
function toSegments(rows: PackLoadoutRow[]): CategorySegment[] {
  const sorted = GEAR_CATEGORIES.map((category) => ({
    category,
    grams: rows.reduce(
      (sum, { gear }) => (gear.category === category ? sum + gear.weightGrams : sum),
      0,
    ),
  }))
    .filter((segment) => segment.grams > 0)
    .sort((a, b) => b.grams - a.grams);

  const top: CategorySegment[] = sorted.slice(0, TOP_SEGMENTS);
  const rest = sorted.slice(TOP_SEGMENTS).reduce((sum, segment) => sum + segment.grams, 0);
  return rest > 0 ? [...top, { category: null, grams: rest }] : top;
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
    segments: toSegments(joined),
  };
}

/** Kilograms with 2 decimals and no unit, as shown on pack cards, e.g. "9.57". */
export function formatPackKg(grams: number): string {
  // Rounds on whole decagrams so that halves (e.g. 1,005 g) round up reliably.
  return (Math.round(grams / 10) / 100).toFixed(2);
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
