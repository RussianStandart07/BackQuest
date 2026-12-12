import type { ActiveQuest } from '@/types';

import { getDb } from './database';

interface ActiveQuestRow {
  sidequest_id: string;
  accepted_at: string;
}

export async function getActiveQuest(): Promise<ActiveQuest | null> {
  const row = await getDb().getFirstAsync<ActiveQuestRow>(
    'SELECT sidequest_id, accepted_at FROM active_quest WHERE id = 1',
  );
  return row ? { sidequestId: row.sidequest_id, acceptedAt: row.accepted_at } : null;
}

/** Replaces any previous active quest; the table holds at most one row. */
export async function setActiveQuest(sidequestId: string, acceptedAt: string): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO active_quest (id, sidequest_id, accepted_at) VALUES (1, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       sidequest_id = excluded.sidequest_id,
       accepted_at = excluded.accepted_at`,
    sidequestId,
    acceptedAt,
  );
}

export async function clearActiveQuest(): Promise<void> {
  await getDb().runAsync('DELETE FROM active_quest');
}
