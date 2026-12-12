import { __setDbForTests } from '@/storage/database';
import { insertEntryAndClearActiveQuest, listEntries } from '@/storage/journalRepository';
import { migrate } from '@/storage/migrations';
import { createPack } from '@/storage/packRepository';
import { deletePhoto, deleteQuietly, importPhoto } from '@/storage/photoStorage';
import type { Db } from '@/storage/types';
import { useJournalStore } from '@/store/journalStore';
import type { JournalEntryInput } from '@/types';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('@/storage/photoStorage', () => ({
  importPhoto: jest.fn(),
  deletePhoto: jest.fn(),
  deleteQuietly: jest.fn(),
}));

const entry: JournalEntryInput = {
  sidequestId: 'q-001',
  title: 'Ridge Supper',
  questDescription: 'Cook a full hot meal on your overnight.',
  mountainRange: null,
  packId: null,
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
  jest.clearAllMocks();
  jest.mocked(importPhoto).mockResolvedValue('journal/new.jpg');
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

  const titles = () => store().entries.map((item) => item.title);

  it('creates entries with and without a photo, matching the database', async () => {
    expect(await store().create({ ...entry, photoPath: null })).toBe(true);
    expect(importPhoto).not.toHaveBeenCalled();

    expect(await store().create({ ...entry, photoPath: null }, 'file:///cache/a.jpg')).toBe(true);

    expect(importPhoto).toHaveBeenCalledWith('file:///cache/a.jpg', 'journal');
    expect(deleteQuietly).toHaveBeenCalledWith('file:///cache/a.jpg');
    expect(store().entries.map((item) => item.photoPath)).toEqual(['journal/new.jpg', null]);
    expect(await listEntries()).toEqual(store().entries);
  });

  it('keeps the photo when an update does not touch it', async () => {
    await store().create(entry);
    const { id } = store().entries[0];

    expect(await store().update(id, { ...entry, title: 'Renamed' })).toBe(true);

    expect(titles()).toEqual(['Renamed']);
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  it('deletes a replaced photo file', async () => {
    await store().create(entry);
    const { id } = store().entries[0];

    await store().update(id, entry, 'file:///cache/b.jpg');

    expect(store().entries[0].photoPath).toBe('journal/new.jpg');
    expect(deletePhoto).toHaveBeenCalledTimes(1);
    expect(deletePhoto).toHaveBeenCalledWith(entry.photoPath);
  });

  it('deletes a removed photo file', async () => {
    await store().create(entry);

    await store().update(store().entries[0].id, { ...entry, photoPath: null });

    expect(store().entries[0].photoPath).toBeNull();
    expect(deletePhoto).toHaveBeenCalledWith(entry.photoPath);
  });

  it('removes an entry and its photo file', async () => {
    await store().create(entry);

    expect(await store().remove(store().entries[0].id)).toBe(true);

    expect(store().entries).toEqual([]);
    expect(await listEntries()).toEqual([]);
    expect(deletePhoto).toHaveBeenCalledWith(entry.photoPath);
  });

  it('leaves state unchanged and deletes the new photo when a write fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await store().create(entry);
    const { entries } = store();
    const { id } = entries[0];
    jest.clearAllMocks();

    const expectFailure = async (action: () => Promise<boolean>) => {
      jest.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('locked'));
      expect(await action()).toBe(false);
      expect(store().entries).toBe(entries);
      expect(store().lastError).not.toBeNull();
      useJournalStore.setState({ lastError: null });
    };

    await expectFailure(() => store().create(entry, 'file:///cache/a.jpg'));
    await expectFailure(() => store().update(id, entry, 'file:///cache/a.jpg'));
    expect(jest.mocked(deletePhoto).mock.calls).toEqual([['journal/new.jpg'], ['journal/new.jpg']]);
    expect(deleteQuietly).not.toHaveBeenCalled();

    jest.clearAllMocks();
    await expectFailure(() => store().remove(id));
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  it('stays newest first after a date change', async () => {
    await store().create({ ...entry, title: 'First', completedAt: '2026-07-01T10:00:00.000Z' });
    await store().create({ ...entry, title: 'Second', completedAt: '2026-07-02T10:00:00.000Z' });
    expect(titles()).toEqual(['Second', 'First']);

    const first = store().entries[1];
    await store().update(first.id, { ...first, completedAt: '2026-07-03T10:00:00.000Z' });

    expect(titles()).toEqual(['First', 'Second']);
    expect(await listEntries()).toEqual(store().entries);
  });

  it('unlinks a pack from its entries only', async () => {
    const a = await createPack({ name: 'A', description: null });
    const b = await createPack({ name: 'B', description: null });
    await store().create({ ...entry, packId: a.id });
    await store().create({ ...entry, packId: b.id });

    store().unlinkPack(a.id);

    expect(store().entries.map((item) => item.packId)).toEqual([b.id, null]);
  });

  it('reports a failed hydrate and rethrows so that bootstrap can retry', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(db, 'getAllAsync').mockRejectedValueOnce(new Error('corrupt'));

    await expect(store().hydrate()).rejects.toThrow('corrupt');
    expect(store().lastError).toBe('Could not load your journal.');
  });
});
