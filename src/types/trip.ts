import type { GearItem } from './gear';

export interface Trip {
  id: number;
  name: string;               // default "My Trip"
  isActive: boolean;          // v1: exactly one active trip
  createdAt: string;
}

/** Membership of a gear item in a trip. Weight is NOT stored here. */
export interface TripChecklistItem {
  id: number;
  tripId: number;
  gearItemId: number;         // FK → gear_items.id ON DELETE CASCADE
  isPacked: boolean;
  addedAt: string;
}

/** Join view model (never persisted). */
export interface TripLoadoutRow extends TripChecklistItem {
  gear: GearItem;
}

export interface TripLoadoutSummary {
  rows: TripLoadoutRow[];     // orphan rows (no matching gear) excluded
  totalCount: number;
  packedCount: number;
  plannedGrams: number;       // Σ gear.weightGrams over rows
  packedGrams: number;        // Σ gear.weightGrams over rows where isPacked
}
