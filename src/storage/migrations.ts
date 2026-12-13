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

/**
 * Schema v3 (DESIGN.md section 4.3.2): the Backpack category. A CHECK can only change by rebuilding
 * gear_items. Dropping that table with foreign keys on would empty every pack through the cascade.
 */
const MIGRATION_3 = `
CREATE TABLE gear_items_v3 (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  brand         TEXT,
  category      TEXT    NOT NULL CHECK (category IN
                  ('Shelter','Sleep System','Cooking','Clothing','Electronics','Backpack','Other')),
  weight_grams  INTEGER NOT NULL CHECK (weight_grams > 0),
  weight_class  TEXT    NOT NULL CHECK (weight_class IN ('Base Weight','Consumable','Worn')),
  notes         TEXT,
  photo_path    TEXT,
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);
INSERT INTO gear_items_v3
  SELECT id, name, brand, category, weight_grams, weight_class, notes, photo_path,
         created_at, updated_at
  FROM gear_items;
-- keep the AUTOINCREMENT high-water mark, so ids of deleted gear are not reused
DELETE FROM sqlite_sequence WHERE name = 'gear_items_v3';
INSERT INTO sqlite_sequence (name, seq)
  SELECT 'gear_items_v3', seq FROM sqlite_sequence WHERE name = 'gear_items';
DROP TABLE gear_items;
ALTER TABLE gear_items_v3 RENAME TO gear_items;
`;

/** Schema v4 (DESIGN.md section 4.3.3): the gear price. A new column needs no table rebuild. */
const MIGRATION_4 = `
ALTER TABLE gear_items ADD COLUMN price REAL CHECK (price IS NULL OR price >= 0);
`;

/** Schema v5 (DESIGN.md section 4.3.4): settings. No existing table changes. */
const MIGRATION_5 = `
CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL          -- JSON
);
`;

/** Schema v6 (DESIGN.md section 4.3.5): pack notes and custom sidequests. No row is rewritten. */
const MIGRATION_6 = `
ALTER TABLE packs ADD COLUMN notes TEXT;
CREATE TABLE custom_sidequests (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT    NOT NULL CHECK (length(trim(title)) > 0),
  description     TEXT    NOT NULL CHECK (length(trim(description)) > 0),
  mountain_range  TEXT    NOT NULL CHECK (length(trim(mountain_range)) > 0),
  region          TEXT    NOT NULL CHECK (region IN
                    ('Western & Central','Eastern & Southern','Higher Ranges')),
  elevation_m     INTEGER NOT NULL CHECK (elevation_m BETWEEN 1 AND 9000),
  distance_km     REAL    NOT NULL CHECK (distance_km > 0 AND distance_km <= 1000),
  days            INTEGER NOT NULL CHECK (days BETWEEN 1 AND 30),
  difficulty      TEXT    NOT NULL CHECK (difficulty IN ('Easy','Medium','Hard')),
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL,
  deleted_at      TEXT                       -- set = hidden, still resolved for past entries
);
`;

interface Migration {
  sql: string;
  /** Set when a table that others reference is dropped, which needs foreign keys off. */
  rebuildsReferencedTable?: boolean;
}

/** The migration at index n brings the database from version n to n + 1. */
const MIGRATIONS: Migration[] = [
  { sql: MIGRATION_1 },
  { sql: MIGRATION_2 },
  { sql: MIGRATION_3, rebuildsReferencedTable: true },
  { sql: MIGRATION_4 },
  { sql: MIGRATION_5 },
  { sql: MIGRATION_6 },
];
export const SCHEMA_VERSION = 6;

/** Applies each missing version in order. A no-op when the database is up to date. */
export async function migrate(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');

  for (let version = row?.user_version ?? 0; version < SCHEMA_VERSION; version += 1) {
    const { sql, rebuildsReferencedTable } = MIGRATIONS[version];
    // SQLite ignores this PRAGMA inside a transaction.
    if (rebuildsReferencedTable) await db.execAsync('PRAGMA foreign_keys = OFF');
    try {
      // The version is written in the same transaction, so a failure keeps the previous one intact.
      await db.withTransactionAsync(async () => {
        await db.execAsync(sql);
        if (rebuildsReferencedTable) {
          const broken = await db.getAllAsync('PRAGMA foreign_key_check');
          if (broken.length > 0) {
            throw new Error(`Migration to version ${version + 1} would break foreign keys.`);
          }
        }
        await db.execAsync(`PRAGMA user_version = ${version + 1}`);
      });
    } finally {
      if (rebuildsReferencedTable) await db.execAsync('PRAGMA foreign_keys = ON');
    }
  }
}
