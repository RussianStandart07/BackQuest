import { DEFAULT_SETTINGS } from '@/constants/settings';
import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { loadSettings, saveSetting } from '@/storage/settingsRepository';
import type { Db } from '@/storage/types';

import { createTestDb } from '../helpers/testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

let db: Db;

beforeEach(async () => {
  db = createTestDb();
  __setDbForTests(db);
  await migrate(db);
});

const insert = (key: string, value: string) =>
  db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?)', key, value);

describe('settingsRepository', () => {
  it('gives the defaults when nothing is stored', async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toMatchObject({
      darkMode: false,
      groupByCategory: false,
      pinSummary: false,
      weightFormat: 'metric',
      packOrder: 'newest',
      gearView: 'standard',
      packingMode: 'checklist',
      currency: 'EUR',
      dailyCalories: 2500,
    });
    expect(DEFAULT_SETTINGS.defaultCategories).toHaveLength(7);
  });

  it('persists values as JSON, one row per key, the latest winning', async () => {
    await saveSetting('darkMode', true);
    await saveSetting('currency', 'CZK');
    await saveSetting('currency', 'GBP');
    await saveSetting('defaultCategories', ['Shelter', 'Cooking']);
    await saveSetting('dailyCalories', 3000);

    expect(await loadSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      darkMode: true,
      currency: 'GBP',
      defaultCategories: ['Shelter', 'Cooking'],
      dailyCalories: 3000,
    });
    expect(await db.getAllAsync("SELECT value FROM settings WHERE key = 'currency'")).toEqual([
      { value: '"GBP"' },
    ]);
  });

  it.each([
    ['darkMode', '"yes"'],
    ['darkMode', 'not json'],
    ['weightFormat', '"stone"'],
    ['weightFormat', '"toString"'],
    ['packOrder', 'null'],
    ['gearView', '1'],
    ['packingMode', '"view"'],
    ['currency', '"CHF"'],
    ['defaultCategories', '[]'],
    ['defaultCategories', '["Shelter","Food"]'],
    ['defaultCategories', '"Shelter"'],
    ['dailyCalories', '499'],
    ['dailyCalories', '10001'],
    ['dailyCalories', '2500.5'],
  ])('falls back to the default for %s = %s', async (key, value) => {
    await insert(key, value);

    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('ignores unknown keys and keeps the valid rows next to invalid ones', async () => {
    await insert('fontSize', '12');
    await insert('toString', '1');
    await insert('pinSummary', 'true');
    await insert('currency', 'broken');

    expect(await loadSettings()).toEqual({ ...DEFAULT_SETTINGS, pinSummary: true });
  });
});
