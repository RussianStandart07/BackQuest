import type { JournalEntry, JournalEntryInput } from '@/types';

import { getDb } from './database';
import type { SqlParam } from './types';

interface JournalRow {
  id: number;
  sidequest_id: string | null;
  title: string;
  quest_description: string | null;
  mountain_range: string | null;
  pack_id: number | null;
  photo_path: string | null;
  completed_at: string;
  latitude: number | null;
  longitude: number | null;
  note: string | null;
}

/** Every column but the id, in the order of toParams. */
const WRITE_COLUMNS = [
  'sidequest_id',
  'title',
  'quest_description',
  'mountain_range',
  'pack_id',
  'photo_path',
  'completed_at',
  'latitude',
  'longitude',
  'note',
];
const COLUMNS = ['id', ...WRITE_COLUMNS].join(', ');

const INSERT = `INSERT INTO journal_entries (${WRITE_COLUMNS.join(', ')})
  VALUES (${WRITE_COLUMNS.map(() => '?').join(', ')})`;
const UPDATE = `UPDATE journal_entries
  SET ${WRITE_COLUMNS.map((column) => `${column} = ?`).join(', ')}
  WHERE id = ?`;

function toParams(input: JournalEntryInput): SqlParam[] {
  return [
    input.sidequestId,
    input.title,
    input.questDescription,
    input.mountainRange,
    input.packId,
    input.photoPath,
    input.completedAt,
    input.latitude,
    input.longitude,
    input.note,
  ];
}

function toEntry(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    sidequestId: row.sidequest_id,
    title: row.title,
    questDescription: row.quest_description,
    mountainRange: row.mountain_range,
    packId: row.pack_id,
    photoPath: row.photo_path,
    completedAt: row.completed_at,
    latitude: row.latitude,
    longitude: row.longitude,
    note: row.note,
  };
}

/** Newest first. */
export async function listEntries(): Promise<JournalEntry[]> {
  const rows = await getDb().getAllAsync<JournalRow>(
    `SELECT ${COLUMNS} FROM journal_entries ORDER BY completed_at DESC, id DESC`,
  );
  return rows.map(toEntry);
}

export async function getEntry(id: number): Promise<JournalEntry | null> {
  const row = await getDb().getFirstAsync<JournalRow>(
    `SELECT ${COLUMNS} FROM journal_entries WHERE id = ?`,
    id,
  );
  return row ? toEntry(row) : null;
}

export async function createEntry(input: JournalEntryInput): Promise<JournalEntry> {
  const { lastInsertRowId } = await getDb().runAsync(INSERT, ...toParams(input));
  return { ...input, id: lastInsertRowId };
}

export async function updateEntry(id: number, input: JournalEntryInput): Promise<JournalEntry> {
  const { changes } = await getDb().runAsync(UPDATE, ...toParams(input), id);
  if (changes === 0) {
    throw new Error(`Journal entry ${id} does not exist.`);
  }
  return { ...input, id };
}

export async function deleteEntry(id: number): Promise<void> {
  await getDb().runAsync('DELETE FROM journal_entries WHERE id = ?', id);
}

/** Writes the entry and ends the active quest, or does neither. */
export async function insertEntryAndClearActiveQuest(
  input: JournalEntryInput,
): Promise<JournalEntry> {
  const db = getDb();
  let entry: JournalEntry | undefined;
  await db.withTransactionAsync(async () => {
    entry = await createEntry(input);
    await db.runAsync('DELETE FROM active_quest');
  });
  return entry!;
}
