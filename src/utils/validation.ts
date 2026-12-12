import {
  MAX_BRAND_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_WEIGHT_GRAMS,
} from '@/constants/limits';
import type { GearFormErrors, GearFormValues, GearValidationResult, WeightUnit } from '@/types';

/**
 * Parses a weight into integer grams. Unit "g" accepts whole numbers only; unit "kg" accepts
 * up to 3 decimals with "." or ",". Returns null for anything else (including signs).
 */
export function parseWeightInput(text: string, unit: WeightUnit): number | null {
  const trimmed = text.trim();
  if (unit === 'g') {
    return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
  }
  const match = /^(\d+)(?:[.,](\d{1,3}))?$/.exec(trimmed);
  if (!match) return null;
  // Integer arithmetic on the two halves avoids errors such as 1.005 * 1000 = 1004.99….
  const [, whole, fraction = ''] = match;
  return Number(whole) * 1000 + Number(fraction.padEnd(3, '0'));
}

export function validateGearInput(values: GearFormValues): GearValidationResult {
  const errors: GearFormErrors = {};

  const name = values.name.trim();
  if (name.length === 0) {
    errors.name = 'Name is required.';
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.name = `Name must be at most ${MAX_NAME_LENGTH} characters.`;
  }

  const brand = values.brand.trim();
  if (brand.length > MAX_BRAND_LENGTH) {
    errors.brand = `Brand must be at most ${MAX_BRAND_LENGTH} characters.`;
  }

  const notes = values.notes.trim();
  if (notes.length > MAX_NOTE_LENGTH) {
    errors.notes = `Notes must be at most ${MAX_NOTE_LENGTH} characters.`;
  }

  const weightGrams = parseWeightInput(values.weightText, values.weightUnit);
  if (weightGrams === null || weightGrams < 1 || weightGrams > MAX_WEIGHT_GRAMS) {
    errors.weight =
      values.weightUnit === 'g'
        ? `Enter whole grams from 1 to ${MAX_WEIGHT_GRAMS}.`
        : `Enter kilograms from 0.001 to ${MAX_WEIGHT_GRAMS / 1000}, with up to 3 decimals.`;
    return { ok: false, errors };
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      brand: brand || null,
      category: values.category,
      weightGrams,
      weightClass: values.weightClass,
      notes: notes || null,
      photoPath: values.photoPath,
    },
  };
}
