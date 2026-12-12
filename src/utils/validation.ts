import {
  MAX_BRAND_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_WEIGHT_GRAMS,
} from '@/constants/limits';
import type {
  GearFormErrors,
  GearFormValues,
  GearValidationResult,
  JournalEntryInput,
  WeightUnit,
} from '@/types';

import { parseLocalDateTime, toLocalDateTimeParts } from './date';
import { parsePriceInput } from './price';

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

  const price = parsePriceInput(values.priceText);
  if (price === undefined) {
    errors.price = 'Enter a price such as 149.90.';
  }

  const weightGrams = parseWeightInput(values.weightText, values.weightUnit);
  if (weightGrams === null || weightGrams < 1 || weightGrams > MAX_WEIGHT_GRAMS) {
    errors.weight =
      values.weightUnit === 'g'
        ? `Enter whole grams from 1 to ${MAX_WEIGHT_GRAMS}.`
        : `Enter kilograms from 0.001 to ${MAX_WEIGHT_GRAMS / 1000}, with up to 3 decimals.`;
    return { ok: false, errors };
  }

  if (price === undefined || Object.keys(errors).length > 0) {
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
      price,
    },
  };
}

/** Raw state of the journal form. */
export interface JournalFormValues {
  title: string;
  sidequestId: string | null;
  questDescription: string | null;
  date: string;               // local, YYYY-MM-DD
  time: string;               // local, HH:mm
  mountainRange: string | null;
  packId: number | null;
  note: string;
  photoPath: string | null;   // currently stored photo (a newly picked URI is separate state)
  latitude: number | null;    // not editable
  longitude: number | null;
  /** The stored timestamp of the edited entry; null for a new one. */
  completedAt: string | null;
}
export type JournalFormErrors = Partial<Record<'title' | 'date' | 'time' | 'note', string>>;
export type JournalValidationResult =
  | { ok: true; value: JournalEntryInput }
  | { ok: false; errors: JournalFormErrors };

export function validateJournalInput(
  values: JournalFormValues,
  now: Date = new Date(),
): JournalValidationResult {
  const errors: JournalFormErrors = {};

  const title = values.title.trim();
  if (title.length === 0) {
    errors.title = 'Title is required.';
  } else if (title.length > MAX_NAME_LENGTH) {
    errors.title = `Title must be at most ${MAX_NAME_LENGTH} characters.`;
  }

  const note = values.note.trim();
  if (note.length > MAX_NOTE_LENGTH) {
    errors.note = `Notes must be at most ${MAX_NOTE_LENGTH} characters.`;
  }

  // An untouched date and time keep the stored timestamp, including its seconds.
  const stored = values.completedAt ? toLocalDateTimeParts(values.completedAt) : null;
  let completedAt = values.completedAt;
  if (!stored || stored.date !== values.date || stored.time !== values.time) {
    completedAt = parseLocalDateTime(values.date, values.time);
    if (completedAt === null) {
      // Probed one at a time to put the message under the field that is wrong.
      if (parseLocalDateTime(values.date, '12:00') === null) {
        errors.date = 'Enter a date as YYYY-MM-DD.';
      } else {
        errors.time = 'Enter a time as HH:mm.';
      }
    } else if (new Date(completedAt) > now) {
      if (values.date > toLocalDateTimeParts(now.toISOString()).date) {
        errors.date = 'The date cannot be in the future.';
      } else {
        errors.time = 'The time cannot be in the future.';
      }
    }
  }

  if (completedAt === null || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      sidequestId: values.sidequestId,
      title,
      questDescription: values.sidequestId === null ? null : values.questDescription,
      mountainRange: values.sidequestId === null ? values.mountainRange : null,
      packId: values.packId,
      photoPath: values.photoPath,
      completedAt,
      latitude: values.latitude,
      longitude: values.longitude,
      note: note || null,
    },
  };
}
