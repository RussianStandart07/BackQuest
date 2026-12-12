import { GEAR_CATEGORIES, WEIGHT_CLASSES } from '@/constants/gear';

export type GearCategory = (typeof GEAR_CATEGORIES)[number];
export type WeightClass = (typeof WEIGHT_CLASSES)[number];

export interface GearItem {
  id: number;
  name: string;               // trimmed, 1..MAX_NAME_LENGTH
  category: GearCategory;
  weightGrams: number;        // integer, 1..MAX_WEIGHT_GRAMS
  weightClass: WeightClass;
  createdAt: string;          // ISO UTC
  updatedAt: string;          // ISO UTC
}

export type GearInput = Pick<GearItem, 'name' | 'category' | 'weightGrams' | 'weightClass'>;

export interface GearFormValues {          // raw form state (weight is text)
  name: string;
  category: GearCategory;
  weightText: string;
  weightClass: WeightClass;
}
export type GearFormErrors = Partial<Record<'name' | 'weight', string>>;
export type GearValidationResult =
  | { ok: true; value: GearInput }
  | { ok: false; errors: GearFormErrors };
