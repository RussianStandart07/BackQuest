import type { BackupData, BackupRow, BackupTableName, BackupTables, BackupValue } from '@/types';

/** A failure with a message that can be shown to the user. */
export class BackupError extends Error {}

export const DATA_ENTRY = 'data.json';

const PHOTO_ENTRY = /^photos\/(gear|journal)\/[A-Za-z0-9_-]+\.[A-Za-z0-9]{1,5}$/;

/** Only these names are ever unpacked, so no entry can point outside the staging folder. */
export function isAllowedEntryName(name: string): boolean {
  return name === DATA_ENTRY || PHOTO_ENTRY.test(name);
}

/** The zip entry of a stored photo path such as "gear/1-a3f9.jpg". */
export function photoEntryName(photoPath: string): string {
  return `photos/${photoPath}`;
}

type ColumnType = 'integer' | 'integer?' | 'real' | 'real?' | 'text' | 'text?';

/**
 * Every column of every table. Reading and writing use these fixed names, never names found in a
 * file. The order of the tables is one in which rows can be inserted without breaking a reference.
 */
export const BACKUP_COLUMNS: Record<BackupTableName, Record<string, ColumnType>> = {
  gear_items: {
    id: 'integer',
    name: 'text',
    brand: 'text?',
    category: 'text',
    weight_grams: 'integer',
    weight_class: 'text',
    notes: 'text?',
    photo_path: 'text?',
    price: 'real?',
    created_at: 'text',
    updated_at: 'text',
  },
  packs: {
    id: 'integer',
    name: 'text',
    description: 'text?',
    notes: 'text?',
    created_at: 'text',
    updated_at: 'text',
  },
  pack_items: {
    id: 'integer',
    pack_id: 'integer',
    gear_item_id: 'integer',
    is_packed: 'integer',
    added_at: 'text',
  },
  active_quest: {
    id: 'integer',
    sidequest_id: 'text',
    accepted_at: 'text',
  },
  custom_sidequests: {
    id: 'integer',
    title: 'text',
    description: 'text',
    mountain_range: 'text',
    region: 'text',
    elevation_m: 'integer',
    distance_km: 'real',
    days: 'integer',
    difficulty: 'text',
    created_at: 'text',
    updated_at: 'text',
    deleted_at: 'text?',
  },
  journal_entries: {
    id: 'integer',
    sidequest_id: 'text?',
    title: 'text',
    quest_description: 'text?',
    mountain_range: 'text?',
    pack_id: 'integer?',
    photo_path: 'text?',
    completed_at: 'text',
    latitude: 'real?',
    longitude: 'real?',
    note: 'text?',
  },
  settings: {
    key: 'text',
    value: 'text',
  },
};

export const BACKUP_TABLE_NAMES = Object.keys(BACKUP_COLUMNS) as BackupTableName[];

/** The tables whose rows may reference a photo, with the folder their photos are kept in. */
const PHOTO_TABLES = [
  { table: 'gear_items', folder: 'gear' },
  { table: 'journal_entries', folder: 'journal' },
] as const;

/** Every photo path the rows reference, once each. */
export function referencedPhotos(tables: BackupTables): string[] {
  const paths = PHOTO_TABLES.flatMap(({ table }) =>
    tables[table].flatMap((row) => (typeof row.photo_path === 'string' ? [row.photo_path] : [])),
  );
  return [...new Set(paths)];
}

/** A copy of the tables with every photo path replaced by what `rename` returns for it. */
export function mapPhotoPaths(
  tables: BackupTables,
  rename: (path: string) => string | null,
): BackupTables {
  const result = { ...tables };
  for (const { table } of PHOTO_TABLES) {
    result[table] = tables[table].map((row) =>
      typeof row.photo_path === 'string' ? { ...row, photo_path: rename(row.photo_path) } : row,
    );
  }
  return result;
}

const invalid = () => new BackupError('This file is not a valid BackQuest backup.');

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function isOfType(value: unknown, type: ColumnType): value is BackupValue {
  if (value === null) return type.endsWith('?');
  if (type.startsWith('integer')) return Number.isSafeInteger(value);
  if (type.startsWith('real')) return Number.isFinite(value);
  return typeof value === 'string';
}

function readRow(row: unknown, columns: Record<string, ColumnType>): BackupRow {
  if (!isObject(row)) throw invalid();
  const result: BackupRow = {};
  for (const [column, type] of Object.entries(columns)) {
    const value = row[column];
    if (!isOfType(value, type)) throw invalid();
    result[column] = value;
  }
  return result;
}

/** The schema that added pack notes and custom sidequests; an older backup has neither. */
const PACK_NOTES_SCHEMA = 6;

/** The rows of a table as an older version wrote them, completed with what was added since. */
function upgradeRows(name: BackupTableName, rows: unknown, schema: number): unknown {
  if (schema >= PACK_NOTES_SCHEMA) return rows;
  if (name === 'custom_sidequests') return rows ?? [];
  if (name === 'packs' && Array.isArray(rows)) {
    return rows.map((row) => (isObject(row) ? { notes: null, ...row } : row));
  }
  return rows;
}

/** Checks the text of data.json and keeps only the known tables and columns. */
export function parseBackupData(text: string, schemaVersion: number): BackupData {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw invalid();
  }
  if (!isObject(data) || data.format !== 'backquest-backup') throw invalid();
  const { formatVersion, schemaVersion: fileSchema, exportedAt } = data;
  if (typeof fileSchema !== 'number' || !Number.isSafeInteger(fileSchema)) throw invalid();
  if (formatVersion !== 1 || fileSchema > schemaVersion) {
    throw new BackupError(
      'This backup cannot be read by this version of BackQuest. Update the app and try again.',
    );
  }
  if (typeof exportedAt !== 'string' || Number.isNaN(Date.parse(exportedAt))) throw invalid();
  if (!isObject(data.tables)) throw invalid();

  const tables = {} as BackupTables;
  for (const name of BACKUP_TABLE_NAMES) {
    const rows = upgradeRows(name, data.tables[name], fileSchema);
    if (!Array.isArray(rows)) throw invalid();
    tables[name] = rows.map((row) => readRow(row, BACKUP_COLUMNS[name]));
  }

  // A row may only reference a photo of its own folder, under a name that can be unpacked.
  for (const { table, folder } of PHOTO_TABLES) {
    for (const { photo_path: path } of tables[table]) {
      if (path === null) continue;
      const value = String(path);
      if (!value.startsWith(`${folder}/`) || !PHOTO_ENTRY.test(photoEntryName(value))) {
        throw invalid();
      }
    }
  }

  return {
    format: 'backquest-backup',
    formatVersion: 1,
    schemaVersion: fileSchema,
    exportedAt,
    tables,
  };
}
