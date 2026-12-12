import { __setDbForTests } from '@/storage/database';
import { insertEntryAndClearActiveQuest } from '@/storage/journalRepository';
import { migrate } from '@/storage/migrations';
import type { Db } from '@/storage/types';
import { useJournalStore } from '@/store/journalStore';
import type { JournalEntryInput } from '@/types';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const entry: JournalEntryInput = {
  sidequestId: 'q-001',
  questTitle: 'Ridge Supper',
  questDescription: 'Cook a full hot meal on your overnight.',
  photoPath: 'journal/1-abcd.jpg',
  completedAt: '2026-07-01T10:00:00.000Z',
  latitude: null,
  longitude: null,
  note: null,
};

const store = () => useJournalStore.getState();

let db: Db;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
  useJournalStore.setState({ entries: [], lastError: null });
});

describe('journalStore', () => {
  it('restores the persisted entries newest first on hydrate (restart)', async () => {
    const older = await insertEntryAndClearActiveQuest(entry);
    const newer = await insertEntryAndClearActiveQuest({
      ...entry,
      completedAt: '2026-07-02T10:00:00.000Z',
    });

    await store().hydrate();

    expect(store().entries).toEqual([newer, older]);
  });

  it('prepends an added entry', () => {
    store().addEntry({ ...entry, id: 1 });
    store().addEntry({ ...entry, id: 2 });

    expect(store().entries.map((item) => item.id)).toEqual([2, 1]);
  });

  it('reports a failed hydrate and rethrows so that bootstrap can retry', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(db, 'getAllAsync').mockRejectedValueOnce(new Error('corrupt'));

    await expect(store().hydrate()).rejects.toThrow('corrupt');
    expect(store().lastError).toBe('Could not load your journal.');
  });
});
