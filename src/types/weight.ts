import type { GearCategory, WeightClass } from './gear';

export interface WeightSummary {
  base: number;               // grams, Base Weight items
  consumable: number;         // grams
  worn: number;               // grams
  total: number;              // grams, base + consumable + worn
  byCategory: Record<GearCategory, Record<WeightClass, number>>;   // every key present, 0 default
}
