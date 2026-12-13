import { __setDbForTests, getDb, initDatabase } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import type { Db } from '@/storage/types';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const NOW = '2025-01-01T00:00:00.000Z';
const TABLES = [
  'active_quest', 'custom_sidequests', 'gear_items', 'journal_entries', 'pack_items', 'packs', 'settings',
];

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

/** Runs migrate, failing right after the statements that contain the marker. */
async function migrateFailingAt(target: Db, marker: string): Promise<void> {
  const execAsync = target.execAsync.bind(target);
  const spy = jest.spyOn(target, 'execAsync').mockImplementation(async (sql) => {
    await execAsync(sql);
    if (sql.includes(marker)) throw new Error('forced failure');
  });
  await expect(migrate(target)).rejects.toThrow('forced failure');
  spy.mockRestore();
}

/** A database as Step 6 left it: version 1 with the old journal table. */
async function createVersion1Db(): Promise<Db> {
  const old = createTestDb();
  await migrateFailingAt(old, 'journal_entries_v2');
  return old;
}

/** A database as Step 7 left it: version 2, without the Backpack category. */
async function createVersion2Db(): Promise<Db> {
  const old = createTestDb();
  await migrateFailingAt(old, 'gear_items_v3');
  return old;
}

/** A database as Step 8 left it: version 3, without the gear price. */
async function createVersion3Db(): Promise<Db> {
  const old = createTestDb();
  await migrateFailingAt(old, 'ADD COLUMN price');
  return old;
}

const foreignKeys = () => db.getFirstAsync('PRAGMA foreign_keys');

describe('migrate', () => {
  it('brings a fresh database to version 6 with all seven tables', async () => {
    expect(await userVersion()).toBe(6);
    const rows = await db.getAllAsync<{ name: string }>(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
    );
    expect(rows.map((row) => row.name)).toEqual(TABLES);
  });

  it('is a no-op when run again and seeds no packs', async () => {
    const gearId = await insertGear();
    await expect(migrate(db)).resolves.toBeUndefined();
    expect(await userVersion()).toBe(6);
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
    expect(await userVersion()).toBe(6);
    expect(await foreignKeys()).toEqual({ foreign_keys: 1 });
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

    expect(await userVersion()).toBe(6);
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

    expect(await userVersion()).toBe(6);
    expect(await count('journal_entries')).toBe(2);
    expect(
      await db.getFirstAsync(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_journal_completed_at'",
      ),
    ).not.toBeNull();
  });
});

describe('migration from version 2 to 3', () => {
  let tentId: number;
  let stoveId: number;
  let deletedId: number;

  const snapshot = async () => ({
    gear: await db.getAllAsync('SELECT * FROM gear_items ORDER BY id'),
    packs: await db.getAllAsync('SELECT * FROM packs ORDER BY id'),
    packItems: await db.getAllAsync('SELECT * FROM pack_items ORDER BY id'),
  });
  const packedRows = () =>
    db.getAllAsync('SELECT pack_id, gear_item_id, is_packed FROM pack_items ORDER BY id');

  beforeEach(async () => {
    db = await createVersion2Db();
    tentId = await insertGear(1200, 'Shelter');
    stoveId = await insertGear(450, 'Cooking', 'Consumable');
    await db.runAsync(
      "UPDATE gear_items SET brand = 'MSR', notes = 'Old', photo_path = 'gear/a.jpg' WHERE id = ?",
      tentId,
    );
    deletedId = await insertGear();
    await db.runAsync('DELETE FROM gear_items WHERE id = ?', deletedId);

    const weekend = await insertPack('Weekend');
    const week = await insertPack('Week');
    for (const packId of [weekend, week]) {
      await insertPackItem(packId, tentId);
      await insertPackItem(packId, stoveId);
    }
    await db.runAsync(
      'UPDATE pack_items SET is_packed = 1 WHERE pack_id = ? AND gear_item_id = ?',
      weekend, tentId,
    );
  });

  it('starts from version 2, where Backpack is not yet allowed', async () => {
    expect(await userVersion()).toBe(2);
    await expect(insertGear(1, 'Backpack')).rejects.toThrow(/CHECK/);
  });

  it('keeps all gear, packs, pack rows and packed flags', async () => {
    const before = await snapshot();

    await migrate(db);

    expect(await userVersion()).toBe(6);
    // Version 4 adds the price column and version 6 the pack notes, both empty for existing rows.
    expect(await snapshot()).toEqual({
      ...before,
      gear: before.gear.map((row) => ({ ...(row as object), price: null })),
      packs: before.packs.map((row) => ({ ...(row as object), notes: null })),
    });
    expect(await packedRows()).toEqual([
      { pack_id: 1, gear_item_id: tentId, is_packed: 1 },
      { pack_id: 1, gear_item_id: stoveId, is_packed: 0 },
      { pack_id: 2, gear_item_id: tentId, is_packed: 0 },
      { pack_id: 2, gear_item_id: stoveId, is_packed: 0 },
    ]);
  });

  it('accepts Backpack and still rejects an unknown category', async () => {
    await migrate(db);

    await expect(insertGear(1500, 'Backpack')).resolves.toBeDefined();
    await expect(insertGear(1, 'Food')).rejects.toThrow(/CHECK/);
  });

  it('does not reuse the id of deleted gear', async () => {
    await migrate(db);

    expect(await insertGear()).toBe(deletedId + 1);
  });

  it('keeps the id high-water mark when all gear was deleted', async () => {
    await db.runAsync('DELETE FROM gear_items');

    await migrate(db);

    expect(await insertGear()).toBe(deletedId + 1);
  });

  it('leaves foreign keys on, with pack rows still cascading', async () => {
    await migrate(db);

    expect(await foreignKeys()).toEqual({ foreign_keys: 1 });
    expect(await db.getAllAsync('PRAGMA foreign_key_check')).toEqual([]);
    await db.runAsync('DELETE FROM gear_items WHERE id = ?', tentId);
    expect(await count('pack_items')).toBe(2);
  });

  it('leaves version 2 intact and foreign keys on when it fails', async () => {
    const before = await snapshot();

    await migrateFailingAt(db, 'gear_items_v3');

    expect(await userVersion()).toBe(2);
    expect(await snapshot()).toEqual(before);
    expect(await foreignKeys()).toEqual({ foreign_keys: 1 });
    await expect(insertGear(1, 'Backpack')).rejects.toThrow(/CHECK/);
  });

  it('rolls back when the foreign key check finds a broken row', async () => {
    await db.execAsync('PRAGMA foreign_keys = OFF');
    await insertPackItem(1, 999);
    await db.execAsync('PRAGMA foreign_keys = ON');
    const before = await snapshot();

    await expect(migrate(db)).rejects.toThrow('foreign keys');

    expect(await userVersion()).toBe(2);
    expect(await snapshot()).toEqual(before);
    expect(await foreignKeys()).toEqual({ foreign_keys: 1 });
  });
});

describe('migration from version 3 to 4', () => {
  const tables = ['gear_items', 'packs', 'pack_items', 'active_quest', 'journal_entries'];
  const snapshot = () =>
    Promise.all(tables.map((table) => db.getAllAsync(`SELECT * FROM ${table} ORDER BY id`)));

  beforeEach(async () => {
    db = await createVersion3Db();
    const tentId = await insertGear(1200, 'Shelter');
    const bagId = await insertGear(1500, 'Backpack');
    const packId = await insertPack();
    await insertPackItem(packId, tentId);
    await insertPackItem(packId, bagId);
    await db.runAsync('UPDATE pack_items SET is_packed = 1 WHERE gear_item_id = ?', tentId);
    await db.runAsync(
      'INSERT INTO active_quest (id, sidequest_id, accepted_at) VALUES (1, ?, ?)',
      'q-001', NOW,
    );
    await insertJournal(48.1, 17.1, 'Trip', packId);
  });

  it('keeps every row unchanged and leaves the price empty', async () => {
    expect(await userVersion()).toBe(3);
    const [gear, packs, ...others] = await snapshot();

    await migrate(db);

    expect(await userVersion()).toBe(6);
    expect(await snapshot()).toEqual([
      gear.map((row) => ({ ...(row as object), price: null })),
      packs.map((row) => ({ ...(row as object), notes: null })),
      ...others,
    ]);
    expect([packs, ...others].map((rows) => rows.length)).toEqual([1, 2, 1, 1]);
    expect(await foreignKeys()).toEqual({ foreign_keys: 1 });
  });

  it('leaves version 3 intact when it fails', async () => {
    const before = await snapshot();

    await migrateFailingAt(db, 'ADD COLUMN price');

    expect(await userVersion()).toBe(3);
    expect(await snapshot()).toEqual(before);
  });
});

describe('migration from version 4 to 5', () => {
  const tables = ['gear_items', 'packs', 'pack_items', 'active_quest', 'journal_entries'];
  const snapshot = () =>
    Promise.all(tables.map((table) => db.getAllAsync(`SELECT * FROM ${table} ORDER BY id`)));

  beforeEach(async () => {
    db = createTestDb();
    await migrateFailingAt(db, 'CREATE TABLE settings');
    const tentId = await insertGear(1200, 'Shelter');
    await db.runAsync('UPDATE gear_items SET price = 149.9 WHERE id = ?', tentId);
    const packId = await insertPack();
    await insertPackItem(packId, tentId);
    await db.runAsync('UPDATE pack_items SET is_packed = 1');
    await db.runAsync(
      'INSERT INTO active_quest (id, sidequest_id, accepted_at) VALUES (1, ?, ?)',
      'q-001', NOW,
    );
    await insertJournal(48.1, 17.1, 'Trip', packId);
  });

  it('keeps every row unchanged and adds an empty settings table', async () => {
    expect(await userVersion()).toBe(4);
    const before = await snapshot();
    const [gear, packs, ...others] = before;

    await migrate(db);

    expect(await userVersion()).toBe(6);
    expect(await snapshot()).toEqual([gear, packs.map((row) => ({ ...(row as object), notes: null })), ...others]);
    expect(before.map((rows) => rows.length)).toEqual([1, 1, 1, 1, 1]);
    expect(await count('settings')).toBe(0);
    expect(await foreignKeys()).toEqual({ foreign_keys: 1 });
  });

  it('leaves version 4 intact when it fails', async () => {
    await migrateFailingAt(db, 'CREATE TABLE settings');

    expect(await userVersion()).toBe(4);
    await expect(count('settings')).rejects.toThrow(/no such table/);
  });
});

describe('migration from version 5 to 6', () => {
  const tables = ['gear_items', 'packs', 'pack_items', 'active_quest', 'journal_entries'];
  const snapshot = () =>
    Promise.all(tables.map((table) => db.getAllAsync(`SELECT * FROM ${table} ORDER BY id`)));
  const settings = () => db.getAllAsync('SELECT * FROM settings');

  beforeEach(async () => {
    db = createTestDb();
    await migrateFailingAt(db, 'CREATE TABLE custom_sidequests');
    const tentId = await insertGear(1200, 'Shelter');
    const packId = await insertPack();
    await insertPackItem(packId, tentId);
    await db.runAsync('UPDATE pack_items SET is_packed = 1');
    await db.runAsync(
      'INSERT INTO active_quest (id, sidequest_id, accepted_at) VALUES (1, ?, ?)',
      'q-001', NOW,
    );
    await insertJournal(48.1, 17.1, 'Trip', packId);
    await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?)', 'darkMode', 'true');
  });

  it('keeps every row unchanged and leaves the pack notes empty', async () => {
    expect(await userVersion()).toBe(5);
    const [gear, packs, ...others] = await snapshot();
    const stored = await settings();

    await migrate(db);

    expect(await userVersion()).toBe(6);
    expect(await snapshot()).toEqual([
      gear,
      packs.map((row) => ({ ...(row as object), notes: null })),
      ...others,
    ]);
    expect(await settings()).toEqual(stored);
    expect(await count('custom_sidequests')).toBe(0);
    expect(await foreignKeys()).toEqual({ foreign_keys: 1 });
  });

  it('leaves version 5 intact when it fails', async () => {
    const before = await snapshot();

    await migrateFailingAt(db, 'CREATE TABLE custom_sidequests');

    expect(await userVersion()).toBe(5);
    expect(await snapshot()).toEqual(before);
    await expect(count('custom_sidequests')).rejects.toThrow(/no such table/);
  });
});

describe('CHECK constraints', () => {
  it.each<[string, (string | number)[]]>([
    ['a blank title', [' ', 'd', 'r', 'Higher Ranges', 1, 1, 1, 'Easy']],
    ['an unknown region', ['t', 'd', 'r', 'North', 1, 1, 1, 'Easy']],
    ['an elevation above 9000', ['t', 'd', 'r', 'Higher Ranges', 9001, 1, 1, 'Easy']],
    ['a zero distance', ['t', 'd', 'r', 'Higher Ranges', 1, 0, 1, 'Easy']],
    ['31 days', ['t', 'd', 'r', 'Higher Ranges', 1, 1, 31, 'Easy']],
    ['an unknown difficulty', ['t', 'd', 'r', 'Higher Ranges', 1, 1, 1, 'Extreme']],
  ])('reject a custom sidequest with %s', async (_, values) => {
    await expect(
      db.runAsync(
        `INSERT INTO custom_sidequests (title, description, mountain_range, region, elevation_m,
           distance_km, days, difficulty, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'a', 'a')`,
        ...values,
      ),
    ).rejects.toThrow(/CHECK/);
  });

  it('reject a negative price and accept none, zero and decimals', async () => {
    const id = await insertGear();
    const setPrice = (price: number | null) =>
      db.runAsync('UPDATE gear_items SET price = ? WHERE id = ?', price, id);

    await expect(setPrice(-0.01)).rejects.toThrow(/CHECK/);
    for (const price of [null, 0, 149.9]) {
      await expect(setPrice(price)).resolves.toBeDefined();
    }
  });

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
