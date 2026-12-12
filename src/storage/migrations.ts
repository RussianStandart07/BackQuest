import type { Db } from './types';

/** Schema v1 (DESIGN.md section 4.3). All tables are created here; later steps add none. */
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

const SCHEMA_VERSION = 1;

/** Brings the database up to SCHEMA_VERSION. A no-op when it is already there. */
export async function migrate(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) >= SCHEMA_VERSION) return;

  // The version is written in the same transaction, so a failure leaves nothing half-created.
  await db.withTransactionAsync(async () => {
    await db.execAsync(MIGRATION_1);
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}
