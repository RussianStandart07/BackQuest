import type { Pack, PackInput, PackItem } from '@/types';
import { nowIso } from '@/utils/date';
import { copyName } from '@/utils/packSummary';

import { getDb } from './database';

interface PackRow {
  id: number;
  name: string;
  description: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface PackItemRow {
  id: number;
  pack_id: number;
  gear_item_id: number;
  is_packed: number;
  added_at: string;
}

function toPack(row: PackRow): Pack {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toPackItem(row: PackItemRow): PackItem {
  return {
    id: row.id,
    packId: row.pack_id,
    gearItemId: row.gear_item_id,
    isPacked: row.is_packed === 1,
    addedAt: row.added_at,
  };
}

/** Oldest first. */
export async function listPacks(): Promise<Pack[]> {
  const rows = await getDb().getAllAsync<PackRow>('SELECT * FROM packs ORDER BY created_at, id');
  return rows.map(toPack);
}

export async function createPack(input: PackInput): Promise<Pack> {
  const now = nowIso();
  const { lastInsertRowId } = await getDb().runAsync(
    'INSERT INTO packs (name, description, created_at, updated_at) VALUES (?, ?, ?, ?)',
    input.name,
    input.description,
    now,
    now,
  );
  return { ...input, id: lastInsertRowId, notes: null, createdAt: now, updatedAt: now };
}

export async function updatePack(id: number, input: PackInput): Promise<Pack> {
  // Read first: it rejects unknown ids and supplies createdAt before anything is written.
  const existing = await getDb().getFirstAsync<PackRow>('SELECT * FROM packs WHERE id = ?', id);
  if (!existing) {
    throw new Error(`Pack ${id} does not exist.`);
  }
  const now = nowIso();
  await getDb().runAsync(
    'UPDATE packs SET name = ?, description = ?, updated_at = ? WHERE id = ?',
    input.name,
    input.description,
    now,
    id,
  );
  return { ...input, id, notes: existing.notes, createdAt: existing.created_at, updatedAt: now };
}

export async function deletePack(id: number): Promise<void> {
  await getDb().runAsync('DELETE FROM packs WHERE id = ?', id);
}

/** `notes` is already trimmed, within the limit, and null when empty. */
export async function setPackNotes(id: number, notes: string | null): Promise<Pack> {
  await getDb().runAsync(
    'UPDATE packs SET notes = ?, updated_at = ? WHERE id = ?',
    notes,
    nowIso(),
    id,
  );
  const row = await getDb().getFirstAsync<PackRow>('SELECT * FROM packs WHERE id = ?', id);
  if (!row) {
    throw new Error(`Pack ${id} does not exist.`);
  }
  return toPack(row);
}

/**
 * A new pack named "<name> (Copy)" with the same description, notes and gear, nothing packed.
 * Either all of it is written or nothing.
 */
export async function duplicatePack(id: number): Promise<{ pack: Pack; rows: PackItem[] }> {
  const db = getDb();
  let copy: { pack: Pack; rows: PackItem[] } | undefined;
  await db.withTransactionAsync(async () => {
    const source = await db.getFirstAsync<PackRow>('SELECT * FROM packs WHERE id = ?', id);
    if (!source) {
      throw new Error(`Pack ${id} does not exist.`);
    }
    const now = nowIso();
    const { lastInsertRowId } = await db.runAsync(
      `INSERT INTO packs (name, description, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      copyName(source.name),
      source.description,
      source.notes,
      now,
      now,
    );
    await db.runAsync(
      `INSERT INTO pack_items (pack_id, gear_item_id, added_at)
       SELECT ?, gear_item_id, ? FROM pack_items WHERE pack_id = ? ORDER BY id`,
      lastInsertRowId,
      now,
      id,
    );
    const pack = await db.getFirstAsync<PackRow>(
      'SELECT * FROM packs WHERE id = ?',
      lastInsertRowId,
    );
    const rows = await db.getAllAsync<PackItemRow>(
      'SELECT * FROM pack_items WHERE pack_id = ? ORDER BY id',
      lastInsertRowId,
    );
    copy = { pack: toPack(pack!), rows: rows.map(toPackItem) };
  });
  return copy!;
}

/** Unpacks every item of the pack. */
export async function uncheckAll(packId: number): Promise<void> {
  await getDb().runAsync('UPDATE pack_items SET is_packed = 0 WHERE pack_id = ?', packId);
}

/** The memberships of all packs, in the order they were added. */
export async function listPackItems(): Promise<PackItem[]> {
  const rows = await getDb().getAllAsync<PackItemRow>('SELECT * FROM pack_items ORDER BY id');
  return rows.map(toPackItem);
}

/** Idempotent: adding an item that is already in the pack returns the existing row unchanged. */
export async function addItem(packId: number, gearId: number): Promise<PackItem> {
  const now = nowIso();
  const { changes, lastInsertRowId } = await getDb().runAsync(
    'INSERT OR IGNORE INTO pack_items (pack_id, gear_item_id, added_at) VALUES (?, ?, ?)',
    packId,
    gearId,
    now,
  );
  if (changes > 0) {
    return { id: lastInsertRowId, packId, gearItemId: gearId, isPacked: false, addedAt: now };
  }
  const existing = await getDb().getFirstAsync<PackItemRow>(
    'SELECT * FROM pack_items WHERE pack_id = ? AND gear_item_id = ?',
    packId,
    gearId,
  );
  if (!existing) {
    throw new Error(`Gear item ${gearId} could not be added to pack ${packId}.`);
  }
  return toPackItem(existing);
}

export async function removeItem(packId: number, gearId: number): Promise<void> {
  await getDb().runAsync(
    'DELETE FROM pack_items WHERE pack_id = ? AND gear_item_id = ?',
    packId,
    gearId,
  );
}

export async function setPacked(packId: number, gearId: number, packed: boolean): Promise<void> {
  const { changes } = await getDb().runAsync(
    'UPDATE pack_items SET is_packed = ? WHERE pack_id = ? AND gear_item_id = ?',
    packed ? 1 : 0,
    packId,
    gearId,
  );
  if (changes === 0) {
    throw new Error(`Gear item ${gearId} is not in pack ${packId}.`);
  }
}
