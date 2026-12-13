import type { CustomQuestInput, CustomSidequest, QuestDifficulty, QuestRegion } from '@/types';
import { nowIso } from '@/utils/date';

import { getDb } from './database';
import type { SqlParam } from './types';

interface CustomQuestRow {
  id: number;
  title: string;
  description: string;
  mountain_range: string;
  region: QuestRegion;
  elevation_m: number;
  distance_km: number;
  days: number;
  difficulty: QuestDifficulty;
  deleted_at: string | null;
}

/** The columns a user writes, in the order of toParams. */
const INPUT_COLUMNS = [
  'title',
  'description',
  'mountain_range',
  'region',
  'elevation_m',
  'distance_km',
  'days',
  'difficulty',
];

function toParams(input: CustomQuestInput): SqlParam[] {
  return [
    input.title,
    input.description,
    input.mountainRange,
    input.region,
    input.elevationM,
    input.distanceKm,
    input.days,
    input.difficulty,
  ];
}

const questId = (rowId: number) => `c-${rowId}`;

function rowIdOf(id: string): number {
  const match = /^c-(\d+)$/.exec(id);
  if (!match) throw new Error(`${id} is not a custom sidequest.`);
  return Number(match[1]);
}

function toQuest(
  rowId: number,
  input: CustomQuestInput,
  deletedAt: string | null,
): CustomSidequest {
  return {
    ...input,
    id: questId(rowId),
    custom: true,
    theme: null,
    place: null,
    note: null,
    deletedAt,
  };
}

/** Oldest first, deleted ones included. */
export async function listCustomQuests(): Promise<CustomSidequest[]> {
  const rows = await getDb().getAllAsync<CustomQuestRow>(
    'SELECT * FROM custom_sidequests ORDER BY id',
  );
  return rows.map((row) =>
    toQuest(
      row.id,
      {
        title: row.title,
        description: row.description,
        mountainRange: row.mountain_range,
        region: row.region,
        elevationM: row.elevation_m,
        distanceKm: row.distance_km,
        days: row.days,
        difficulty: row.difficulty,
      },
      row.deleted_at,
    ),
  );
}

export async function createCustomQuest(input: CustomQuestInput): Promise<CustomSidequest> {
  const now = nowIso();
  const { lastInsertRowId } = await getDb().runAsync(
    `INSERT INTO custom_sidequests (${INPUT_COLUMNS.join(', ')}, created_at, updated_at)
     VALUES (${INPUT_COLUMNS.map(() => '?').join(', ')}, ?, ?)`,
    ...toParams(input),
    now,
    now,
  );
  return toQuest(lastInsertRowId, input, null);
}

export async function updateCustomQuest(
  id: string,
  input: CustomQuestInput,
): Promise<CustomSidequest> {
  const rowId = rowIdOf(id);
  const { changes } = await getDb().runAsync(
    `UPDATE custom_sidequests
     SET ${INPUT_COLUMNS.map((column) => `${column} = ?`).join(', ')}, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    ...toParams(input),
    nowIso(),
    rowId,
  );
  if (changes === 0) {
    throw new Error(`Sidequest ${id} does not exist.`);
  }
  return toQuest(rowId, input, null);
}

/**
 * Hides the quest and keeps its row for past entries. The active quest is left as it is.
 * Resolves to the time of deletion, or to null when the quest is the active one.
 */
export async function deleteCustomQuest(id: string): Promise<string | null> {
  const rowId = rowIdOf(id);
  const now = nowIso();
  // One statement, so the quest cannot become active between the check and the write.
  const { changes } = await getDb().runAsync(
    `UPDATE custom_sidequests SET deleted_at = ?
     WHERE id = ? AND deleted_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM active_quest WHERE sidequest_id = ?)`,
    now,
    rowId,
    id,
  );
  if (changes > 0) return now;
  const active = await getDb().getFirstAsync(
    'SELECT 1 AS found FROM active_quest WHERE sidequest_id = ?',
    id,
  );
  if (active) return null;
  throw new Error(`Sidequest ${id} does not exist.`);
}
