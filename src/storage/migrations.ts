import type { Db } from './types';

/** Schema v1 (DESIGN.md section 4.3). */
const MIGRATION_1 = `
CREATE TABLE gear_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  brand         TEXT,
  category      TEXT    NOT NULL CHECK (category IN
                  ('Shelter','Sleep System','Cooking','Clothing','Electronics','Other')),
  weight_grams  INTEGER NOT NULL CHECK (weight_grams > 0),
  weight_class  TEXT    NOT NULL CHECK (weight_class IN ('Base Weight','Consumable','Worn')),
  notes         TEXT,
  photo_path    TEXT,
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);

CREATE TABLE packs (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  description  TEXT,
  created_at   TEXT    NOT NULL,
  updated_at   TEXT    NOT NULL
);

CREATE TABLE pack_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  pack_id       INTEGER NOT NULL REFERENCES packs(id)      ON DELETE CASCADE,
  gear_item_id  INTEGER NOT NULL REFERENCES gear_items(id) ON DELETE CASCADE,
  is_packed     INTEGER NOT NULL DEFAULT 0 CHECK (is_packed IN (0,1)),
  added_at      TEXT    NOT NULL,
  UNIQUE (pack_id, gear_item_id)
);
CREATE INDEX idx_pack_items_pack ON pack_items(pack_id);

CREATE TABLE active_quest (                    -- at most one row
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  sidequest_id TEXT    NOT NULL,
  accepted_at  TEXT    NOT NULL
);

CREATE TABLE journal_entries (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  sidequest_id       TEXT    NOT NULL,
  quest_title        TEXT    NOT NULL,
  quest_description  TEXT    NOT NULL,
  photo_path         TEXT    NOT NULL,
  completed_at       TEXT    NOT NULL,
  latitude           REAL,
  longitude          REAL,
  note               TEXT,
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE INDEX idx_journal_completed_at ON journal_entries(completed_at DESC);
`;

/**
 * Schema v2 (DESIGN.md section 4.3.1): journal entries without a quest or photo. SQLite cannot drop
 * NOT NULL, so the table is rebuilt and the existing entries are copied over.
 */
const MIGRATION_2 = `
CREATE TABLE journal_entries_v2 (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  sidequest_id       TEXT,
  title              TEXT    NOT NULL CHECK (length(trim(title)) > 0),
  quest_description  TEXT,
  mountain_range     TEXT,
  pack_id            INTEGER REFERENCES packs(id) ON DELETE SET NULL,
  photo_path         TEXT,
  completed_at       TEXT    NOT NULL,
  latitude           REAL,
  longitude          REAL,
  note               TEXT,
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
INSERT INTO journal_entries_v2
  (id, sidequest_id, title, quest_description, photo_path, completed_at, latitude, longitude, note)
  SELECT id, sidequest_id, quest_title, quest_description, photo_path, completed_at,
         latitude, longitude, note
  FROM journal_entries;
DROP TABLE journal_entries;
ALTER TABLE journal_entries_v2 RENAME TO journal_entries;
CREATE INDEX idx_journal_completed_at ON journal_entries(completed_at DESC);
`;

/** The migration at index n brings the database from version n to n + 1. */
const MIGRATIONS = [MIGRATION_1, MIGRATION_2];
const SCHEMA_VERSION = 2;

/** Applies each missing version in order. A no-op when the database is up to date. */
export async function migrate(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');

  for (let version = row?.user_version ?? 0; version < SCHEMA_VERSION; version += 1) {
    // The version is written in the same transaction, so a failure leaves the previous one intact.
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
