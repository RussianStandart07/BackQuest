import type { JournalEntry, JournalEntryInput } from '@/types';

import { getDb } from './database';

interface JournalRow {
  id: number;
  sidequest_id: string;
  quest_title: string;
  quest_description: string;
  photo_path: string;
  completed_at: string;
  latitude: number | null;
  longitude: number | null;
  note: string | null;
}

const COLUMNS = `id, sidequest_id, quest_title, quest_description, photo_path,
  completed_at, latitude, longitude, note`;

function toEntry(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    sidequestId: row.sidequest_id,
    questTitle: row.quest_title,
    questDescription: row.quest_description,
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

/** Writes the entry and ends the active quest, or does neither. */
export async function insertEntryAndClearActiveQuest(
  input: JournalEntryInput,
): Promise<JournalEntry> {
  const db = getDb();
  let id = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      `INSERT INTO journal_entries (sidequest_id, quest_title, quest_description, photo_path,
         completed_at, latitude, longitude, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      input.sidequestId,
      input.questTitle,
      input.questDescription,
      input.photoPath,
      input.completedAt,
      input.latitude,
      input.longitude,
      input.note,
    );
    id = result.lastInsertRowId;
    await db.runAsync('DELETE FROM active_quest');
  });
  return { ...input, id };
}
