import { MAX_NAME_LENGTH, MAX_WEIGHT_GRAMS } from '@/constants/limits';
import type { GearFormErrors, GearFormValues, GearValidationResult } from '@/types';

/** Parses whole grams only. Returns null for anything that is not an unsigned integer. */
export function parseWeightInput(text: string): number | null {
  const trimmed = text.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
}

export function validateGearInput(values: GearFormValues): GearValidationResult {
  const errors: GearFormErrors = {};

  const name = values.name.trim();
  if (name.length === 0) {
    errors.name = 'Name is required.';
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.name = `Name must be at most ${MAX_NAME_LENGTH} characters.`;
  }

  const weightGrams = parseWeightInput(values.weightText);
  if (weightGrams === null || weightGrams < 1 || weightGrams > MAX_WEIGHT_GRAMS) {
    errors.weight = `Enter whole grams from 1 to ${MAX_WEIGHT_GRAMS}.`;
    return { ok: false, errors };
  }

  if (errors.name) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      category: values.category,
      weightGrams,
      weightClass: values.weightClass,
    },
  };
}
