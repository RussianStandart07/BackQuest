import { __setDbForTests, getDb, initDatabase } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import type { Db } from '@/storage/types';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const NOW = '2025-01-01T00:00:00.000Z';
const TABLES = ['active_quest', 'gear_items', 'journal_entries', 'pack_items', 'packs'];

let db: Db;

beforeEach(async () => {
  db = createTestDb();
  __setDbForTests(db);
  await migrate(db);
});

async function userVersion(): Promise<number | undefined> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version;
}

async function count(table: string): Promise<number | undefined> {
  const row = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return row?.n;
}

async function insertGear(
  weightGrams = 850,
  category = 'Shelter',
  weightClass = 'Base Weight',
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO gear_items (name, category, weight_grams, weight_class, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    'Tent', category, weightGrams, weightClass, NOW, NOW,
  );
  return result.lastInsertRowId;
}

async function insertPack(name = 'Weekend'): Promise<number> {
  const result = await db.runAsync(
    'INSERT INTO packs (name, created_at, updated_at) VALUES (?, ?, ?)',
    name, NOW, NOW,
  );
  return result.lastInsertRowId;
}

async function insertPackItem(packId: number, gearId: number): Promise<void> {
  await db.runAsync(
    'INSERT INTO pack_items (pack_id, gear_item_id, added_at) VALUES (?, ?, ?)',
    packId, gearId, NOW,
  );
}

function insertJournal(
  latitude: number | null,
  longitude: number | null,
  title = 'Title',
  packId: number | null = null,
) {
  return db.runAsync(
    `INSERT INTO journal_entries (title, pack_id, completed_at, latitude, longitude)
     VALUES (?, ?, ?, ?, ?)`,
    title, packId, NOW, latitude, longitude,
  );
}

/** A database as Step 6 left it: version 1 with the old journal table. */
async function createVersion1Db(): Promise<Db> {
  const old = createTestDb();
  // Lets the first migration through and fails the second one after its statements have run.
  const execAsync = old.execAsync.bind(old);
  const spy = jest.spyOn(old, 'execAsync').mockImplementation(async (sql) => {
    await execAsync(sql);
    if (sql.includes('journal_entries_v2')) throw new Error('forced failure');
  });
  await expect(migrate(old)).rejects.toThrow('forced failure');
  spy.mockRestore();
  return old;
}

describe('migrate', () => {
  it('brings a fresh database to version 2 with all five tables', async () => {
    expect(await userVersion()).toBe(2);
    const rows = await db.getAllAsync<{ name: string }>(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
    );
    expect(rows.map((row) => row.name)).toEqual(TABLES);
  });

  it('is a no-op when run again and seeds no packs', async () => {
    const gearId = await insertGear();
    await expect(migrate(db)).resolves.toBeUndefined();
    expect(await userVersion()).toBe(2);
    expect(await count('gear_items')).toBe(1);
    expect(gearId).toBe(1);
    expect(await count('packs')).toBe(0);
  });

  it('runs through initDatabase on the injected connection, with foreign keys on', async () => {
    const fresh = createTestDb();
    __setDbForTests(fresh);
    await initDatabase();
    await initDatabase();
    db = fresh;

    expect(getDb()).toBe(fresh);
    expect(await userVersion()).toBe(2);
    expect(await db.getFirstAsync('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 });
  });
});

describe('migration from version 1 to 2', () => {
  const OLD_ROWS = [
    {
      id: 3,
      sidequest_id: 'q-001',
      quest_title: 'Ridge Supper',
      quest_description: 'Cook a meal.',
      photo_path: 'journal/a.jpg',
      completed_at: '2026-07-01T10:11:12.345Z',
      latitude: 48.4,
      longitude: 17.3,
      note: 'Windy',
    },
    {
      id: 7,
      sidequest_id: 'q-002',
      quest_title: 'Limestone Lookout',
      quest_description: 'Take a photo.',
      photo_path: 'journal/b.jpg',
      completed_at: '2026-07-02T10:00:00.000Z',
      latitude: null,
      longitude: null,
      note: null,
    },
  ];
  const allRows = () => db.getAllAsync('SELECT * FROM journal_entries ORDER BY id');

  beforeEach(async () => {
    db = await createVersion1Db();
    for (const row of OLD_ROWS) {
      await db.runAsync(
        `INSERT INTO journal_entries (id, sidequest_id, quest_title, quest_description, photo_path,
           completed_at, latitude, longitude, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ...Object.values(row),
      );
    }
  });

  it('leaves version 1 and its entries intact when it fails', async () => {
    jest.spyOn(db, 'execAsync').mockRejectedValueOnce(new Error('disk full'));

    await expect(migrate(db)).rejects.toThrow('disk full');

    expect(await userVersion()).toBe(1);
    expect(await allRows()).toEqual(OLD_ROWS);
  });

  it('preserves every value of the existing entries', async () => {
    await migrate(db);

    expect(await userVersion()).toBe(2);
    expect(await allRows()).toEqual(
      OLD_ROWS.map(({ quest_title, ...row }) => ({
        ...row,
        title: quest_title,
        mountain_range: null,
        pack_id: null,
      })),
    );
    // New ids continue after the highest copied one.
    expect((await insertJournal(null, null)).lastInsertRowId).toBe(8);
  });

  it('recreates the date index and does nothing when run again', async () => {
    await migrate(db);
    await migrate(db);

    expect(await userVersion()).toBe(2);
    expect(await count('journal_entries')).toBe(2);
    expect(
      await db.getFirstAsync(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_journal_completed_at'",
      ),
    ).not.toBeNull();
  });
});

describe('CHECK constraints', () => {
  it.each([0, -1])('reject the gear weight %p', async (weight) => {
    await expect(insertGear(weight)).rejects.toThrow(/CHECK/);
  });

  it('reject an invalid category', async () => {
    await expect(insertGear(1, 'Food')).rejects.toThrow(/CHECK/);
  });

  it('reject an invalid weight class', async () => {
    await expect(insertGear(1, 'Other', 'Heavy')).rejects.toThrow(/CHECK/);
  });

  it('reject a blank pack name', async () => {
    await expect(insertPack('   ')).rejects.toThrow(/CHECK/);
  });

  it('reject a second active quest row', async () => {
    const insert = (id: number) =>
      db.runAsync(
        'INSERT INTO active_quest (id, sidequest_id, accepted_at) VALUES (?, ?, ?)',
        id, 'q-001', NOW,
      );
    await insert(1);
    await expect(insert(2)).rejects.toThrow(/CHECK/);
  });

  it('reject a blank journal title', async () => {
    await expect(insertJournal(null, null, '   ')).rejects.toThrow(/CHECK/);
  });

  it('reject a journal row with only one coordinate', async () => {
    await expect(insertJournal(48.1, null)).rejects.toThrow(/CHECK/);
    await expect(insertJournal(null, 17.1)).rejects.toThrow(/CHECK/);
    await expect(insertJournal(48.1, 17.1)).resolves.toBeDefined();
    await expect(insertJournal(null, null)).resolves.toBeDefined();
  });
});

describe('foreign keys', () => {
  let gearId: number;
  let packId: number;

  beforeEach(async () => {
    gearId = await insertGear();
    packId = await insertPack();
    await insertPackItem(packId, gearId);
  });

  it('removes pack rows when the gear item is deleted', async () => {
    await db.runAsync('DELETE FROM gear_items WHERE id = ?', gearId);
    expect(await count('pack_items')).toBe(0);
    expect(await count('packs')).toBe(1);
  });

  it('keeps journal entries of a deleted pack and unlinks them', async () => {
    await insertJournal(null, null, 'Trip', packId);
    await db.runAsync('DELETE FROM packs WHERE id = ?', packId);
    expect(await db.getAllAsync('SELECT title, pack_id FROM journal_entries')).toEqual([
      { title: 'Trip', pack_id: null },
    ]);
  });

  it('removes pack rows but keeps gear when the pack is deleted', async () => {
    await db.runAsync('DELETE FROM packs WHERE id = ?', packId);
    expect(await count('pack_items')).toBe(0);
    expect(await count('gear_items')).toBe(1);
  });
});
