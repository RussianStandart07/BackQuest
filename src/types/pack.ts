import type { GearCategory, GearItem } from './gear';

export interface Pack {
  id: number;
  name: string;               // trimmed, 1..MAX_NAME_LENGTH
  description: string | null; // optional subtitle, ≤ MAX_DESCRIPTION_LENGTH
  createdAt: string;
  updatedAt: string;
}
export type PackInput = Pick<Pack, 'name' | 'description'>;

/** Membership of a gear item in a pack. Weight is NOT stored here. */
export interface PackItem {
  id: number;
  packId: number;             // FK → packs.id ON DELETE CASCADE
  gearItemId: number;         // FK → gear_items.id ON DELETE CASCADE
  isPacked: boolean;
  addedAt: string;
}

/** Join view model (never persisted). */
export interface PackLoadoutRow extends PackItem {
  gear: GearItem;
}

export interface CategorySegment {
  category: GearCategory | null;   // null = all remaining categories combined
  grams: number;
}

export interface PackSummary {
  rows: PackLoadoutRow[];     // orphan rows (no matching gear) excluded
  totalCount: number;
  packedCount: number;
  plannedGrams: number;       // Σ gear.weightGrams over rows
  packedGrams: number;        // Σ gear.weightGrams over rows where isPacked
  baseGrams: number;          // Σ over rows with weightClass 'Base Weight'
  segments: CategorySegment[];// top 4 categories by weight (desc), then the rest; no zero entries
}
