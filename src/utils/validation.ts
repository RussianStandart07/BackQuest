import {
  MAX_BRAND_LENGTH,
  MAX_DISTANCE_KM,
  MAX_ELEVATION_M,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_QUEST_DAYS,
  MAX_WEIGHT_GRAMS,
  MIN_DISTANCE_KM,
} from '@/constants/limits';
import type {
  CustomQuestInput,
  GearFormErrors,
  GearFormValues,
  GearValidationResult,
  JournalEntryInput,
  QuestDifficulty,
  QuestRegion,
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

/** Raw state of the custom sidequest form. */
export interface CustomQuestFormValues {
  title: string;
  mountainRange: string;
  /** Set by the range itself for a catalog range, otherwise picked; null = not picked. */
  region: QuestRegion | null;
  elevationText: string;
  distanceText: string;
  daysText: string;
  difficulty: QuestDifficulty | null;
  description: string;
}
export type CustomQuestFormErrors = Partial<
  Record<
    | 'title'
    | 'mountainRange'
    | 'region'
    | 'elevation'
    | 'distance'
    | 'days'
    | 'difficulty'
    | 'description',
    string
  >
>;
export type CustomQuestValidationResult =
  | { ok: true; value: CustomQuestInput }
  | { ok: false; errors: CustomQuestFormErrors };

/** A whole number from 1 to `max`, or null. */
function parseCount(text: string, max: number): number | null {
  const value = /^\d+$/.test(text.trim()) ? Number(text.trim()) : 0;
  return value >= 1 && value <= max ? value : null;
}

/** Kilometres with "." or ",", or null. */
function parseDistance(text: string): number | null {
  const trimmed = text.trim().replace(',', '.');
  const value = /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : 0;
  return value >= MIN_DISTANCE_KM && value <= MAX_DISTANCE_KM ? value : null;
}

/** `catalogRegion` is the region of the typed range when it is one of the catalog. */
export function validateCustomQuestInput(
  values: CustomQuestFormValues,
  catalogRegion: QuestRegion | null,
): CustomQuestValidationResult {
  const errors: CustomQuestFormErrors = {};
  const text = (
    key: 'title' | 'mountainRange' | 'description',
    label: string,
    max: number,
  ) => {
    const value = values[key].trim();
    if (value.length === 0) errors[key] = `${label} is required.`;
    else if (value.length > max) errors[key] = `${label} must be at most ${max} characters.`;
    return value;
  };

  const title = text('title', 'Title', MAX_NAME_LENGTH);
  const mountainRange = text('mountainRange', 'Mountain range', MAX_NAME_LENGTH);
  const description = text('description', 'Description', MAX_NOTE_LENGTH);

  const region = catalogRegion ?? values.region;
  if (region === null) errors.region = 'Choose a region.';
  const { difficulty } = values;
  if (difficulty === null) errors.difficulty = 'Choose a difficulty.';

  const elevationM = parseCount(values.elevationText, MAX_ELEVATION_M);
  if (elevationM === null) errors.elevation = `Enter whole metres from 1 to ${MAX_ELEVATION_M}.`;
  const distanceKm = parseDistance(values.distanceText);
  if (distanceKm === null) {
    errors.distance = `Enter kilometres from ${MIN_DISTANCE_KM} to ${MAX_DISTANCE_KM}.`;
  }
  const days = parseCount(values.daysText, MAX_QUEST_DAYS);
  if (days === null) errors.days = `Enter whole days from 1 to ${MAX_QUEST_DAYS}.`;

  if (
    region === null ||
    difficulty === null ||
    elevationM === null ||
    distanceKm === null ||
    days === null ||
    Object.keys(errors).length > 0
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      title,
      mountainRange,
      region,
      elevationM,
      distanceKm,
      days,
      difficulty,
      description,
    },
  };
}
