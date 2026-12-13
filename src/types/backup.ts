export type BackupValue = string | number | null;
export type BackupRow = Record<string, BackupValue>;

export type BackupTableName =
  | 'gear_items'
  | 'packs'
  | 'pack_items'
  | 'active_quest'
  | 'custom_sidequests'
  | 'journal_entries'
  | 'settings';

/** The rows as they are stored, under their column names. */
export type BackupTables = Record<BackupTableName, BackupRow[]>;

/** The content of data.json. */
export interface BackupData {
  format: 'backquest-backup';
  formatVersion: 1;
  schemaVersion: number;
  exportedAt: string;          // ISO UTC
  tables: BackupTables;
}
