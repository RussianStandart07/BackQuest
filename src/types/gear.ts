import { GEAR_CATEGORIES, WEIGHT_CLASSES, WEIGHT_UNITS } from '@/constants/gear';

export type GearCategory = (typeof GEAR_CATEGORIES)[number];
export type WeightClass = (typeof WEIGHT_CLASSES)[number];
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export interface GearItem {
  id: number;
  name: string;               // trimmed, 1..MAX_NAME_LENGTH
  brand: string | null;       // trimmed, ≤ MAX_BRAND_LENGTH; empty → null
  category: GearCategory;
  weightGrams: number;        // integer, 1..MAX_WEIGHT_GRAMS
  weightClass: WeightClass;
  notes: string | null;       // trimmed, ≤ MAX_NOTE_LENGTH; empty → null
  photoPath: string | null;   // RELATIVE to Paths.document, e.g. "gear/1752485531000-a3f9.jpg"
  price: number | null;       // EUR, 0..MAX_PRICE, at most 2 decimals
  createdAt: string;          // ISO UTC
  updatedAt: string;          // ISO UTC
}

export type GearInput = Pick<
  GearItem,
  'name' | 'brand' | 'category' | 'weightGrams' | 'weightClass' | 'notes' | 'photoPath' | 'price'
>;

export interface GearFormValues {          // raw form state (weight is text)
  name: string;
  brand: string;
  category: GearCategory;
  weightText: string;
  weightUnit: WeightUnit;
  priceText: string;                       // empty = no price
  weightClass: WeightClass;
  notes: string;
  photoPath: string | null;                // currently stored photo (a newly picked URI is separate state)
}
export type GearFormErrors = Partial<Record<'name' | 'brand' | 'weight' | 'notes' | 'price', string>>;
export type GearValidationResult =
  | { ok: true; value: GearInput }
  | { ok: false; errors: GearFormErrors };
