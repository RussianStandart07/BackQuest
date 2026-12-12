import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { clearActiveQuest, getActiveQuest, setActiveQuest } from '@/storage/questRepository';
import type { Db } from '@/storage/types';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

let db: Db;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
});

const countRows = async () =>
  (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM active_quest'))?.n;

describe('questRepository', () => {
  it('returns null when no quest is active', async () => {
    expect(await getActiveQuest()).toBeNull();
  });

  it('sets, gets and clears the active quest', async () => {
    await setActiveQuest('q-001', '2026-07-14T09:00:00.000Z');
    expect(await getActiveQuest()).toEqual({
      sidequestId: 'q-001',
      acceptedAt: '2026-07-14T09:00:00.000Z',
    });

    await clearActiveQuest();
    expect(await getActiveQuest()).toBeNull();
  });

  it('replaces the previous quest, keeping one row', async () => {
    await setActiveQuest('q-001', '2026-07-14T09:00:00.000Z');
    await setActiveQuest('q-002', '2026-07-15T10:00:00.000Z');

    expect(await getActiveQuest()).toEqual({
      sidequestId: 'q-002',
      acceptedAt: '2026-07-15T10:00:00.000Z',
    });
    expect(await countRows()).toBe(1);
  });
});
