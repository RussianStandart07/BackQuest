import type { GearCategory, GearInput, GearItem, WeightClass } from '@/types';
import { nowIso } from '@/utils/date';

import { getDb } from './database';

interface GearRow {
  id: number;
  name: string;
  brand: string | null;
  category: GearCategory;
  weight_grams: number;
  weight_class: WeightClass;
  notes: string | null;
  photo_path: string | null;
  price: number | null;
  created_at: string;
  updated_at: string;
}

function toModel(row: GearRow): GearItem {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category,
    weightGrams: row.weight_grams,
    weightClass: row.weight_class,
    notes: row.notes,
    photoPath: row.photo_path,
    price: row.price,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getGear(id: number): Promise<GearItem> {
  const row = await getDb().getFirstAsync<GearRow>('SELECT * FROM gear_items WHERE id = ?', id);
  if (!row) {
    throw new Error(`Gear item ${id} does not exist.`);
  }
  return toModel(row);
}

export async function listGear(): Promise<GearItem[]> {
  const rows = await getDb().getAllAsync<GearRow>(
    'SELECT * FROM gear_items ORDER BY name COLLATE NOCASE, id',
  );
  return rows.map(toModel);
}

export async function createGear(input: GearInput): Promise<GearItem> {
  const now = nowIso();
  const { lastInsertRowId } = await getDb().runAsync(
    `INSERT INTO gear_items
       (name, brand, category, weight_grams, weight_class, notes, photo_path, price, created_at,
        updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.name,
    input.brand,
    input.category,
    input.weightGrams,
    input.weightClass,
    input.notes,
    input.photoPath,
    input.price,
    now,
    now,
  );
  // Built from the values just written, so that a failing re-read cannot turn a saved row into
  // a reported failure.
  return { ...input, id: lastInsertRowId, createdAt: now, updatedAt: now };
}

export async function updateGear(id: number, input: GearInput): Promise<GearItem> {
  // Read first: it rejects unknown ids and supplies createdAt before anything is written.
  const existing = await getGear(id);
  const now = nowIso();
  await getDb().runAsync(
    `UPDATE gear_items
        SET name = ?, brand = ?, category = ?, weight_grams = ?, weight_class = ?, notes = ?,
            photo_path = ?, price = ?, updated_at = ?
      WHERE id = ?`,
    input.name,
    input.brand,
    input.category,
    input.weightGrams,
    input.weightClass,
    input.notes,
    input.photoPath,
    input.price,
    now,
    id,
  );
  return { ...input, id, createdAt: existing.createdAt, updatedAt: now };
}

export async function deleteGear(id: number): Promise<void> {
  await getDb().runAsync('DELETE FROM gear_items WHERE id = ?', id);
}
