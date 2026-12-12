import { DEFAULT_SETTINGS } from '@/constants/settings';
import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import type { Db } from '@/storage/types';
import { useSettingsStore } from '@/store/settingsStore';
import { parseCaloriesInput } from '@/utils/settings';

import { createTestDb } from '../helpers/testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const initialState = useSettingsStore.getState();
const state = () => useSettingsStore.getState();
let db: Db;

beforeEach(async () => {
  db = createTestDb();
  __setDbForTests(db);
  await migrate(db);
  useSettingsStore.setState(initialState, true);
});

afterEach(() => jest.restoreAllMocks());

describe('settingsStore', () => {
  it('starts with the defaults', () => {
    expect(state().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('writes through and restores after a restart', async () => {
    expect(await state().setSetting('weightFormat', 'imperial')).toBe(true);
    expect(await state().setSetting('groupByCategory', true)).toBe(true);
    expect(state().settings.weightFormat).toBe('imperial');

    useSettingsStore.setState(initialState, true);
    await state().hydrate();

    expect(state().settings).toEqual({
      ...DEFAULT_SETTINGS,
      weightFormat: 'imperial',
      groupByCategory: true,
    });
  });

  it('leaves the state unchanged when the write fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('disk full'));

    expect(await state().setSetting('darkMode', true)).toBe(false);

    expect(state().settings.darkMode).toBe(false);
    expect(state().lastError).toBe('Could not save the setting.');
  });

  it('rejects a value that is not allowed without writing it', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(await state().setSetting('defaultCategories', [])).toBe(false);
    expect(await state().setSetting('dailyCalories', 100)).toBe(false);

    expect(state().settings).toEqual(DEFAULT_SETTINGS);
    expect(await db.getAllAsync('SELECT * FROM settings')).toEqual([]);
  });
});

describe('parseCaloriesInput', () => {
  it.each([
    ['500', 500],
    [' 10000 ', 10000],
    ['499', null],
    ['10001', null],
    ['2500.5', null],
    ['-600', null],
    ['', null],
  ])('reads %p as %p', (text, value) => {
    expect(parseCaloriesInput(text)).toBe(value);
  });
});
