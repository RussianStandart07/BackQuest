import { MAX_NOTE_LENGTH } from '@/constants/limits';
import { SIDEQUEST_POOL } from '@/data/sidequests';
import { completeQuest } from '@/services/completeQuestService';
import { __setDbForTests } from '@/storage/database';
import { listEntries } from '@/storage/journalRepository';
import { migrate } from '@/storage/migrations';
import { deletePhoto, deleteQuietly, importPhoto } from '@/storage/photoStorage';
import { getActiveQuest, setActiveQuest } from '@/storage/questRepository';
import type { Db } from '@/storage/types';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('@/storage/photoStorage', () => ({
  importPhoto: jest.fn(),
  deletePhoto: jest.fn(),
  deleteQuietly: jest.fn(),
}));

const sidequest = SIDEQUEST_POOL[0];
const input = {
  sidequest,
  sourceUri: 'file:///cache/a.jpg',
  note: '  Great sunset  ',
  coords: { latitude: 48.4, longitude: 17.3 },
  packId: null,
};
const NOW = '2026-07-14T09:05:00.000Z';

let db: Db;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
  await setActiveQuest(sidequest.id, '2026-07-13T08:00:00.000Z');
  jest.clearAllMocks();
  jest.mocked(importPhoto).mockResolvedValue('journal/photo.jpg');
  jest.useFakeTimers({ now: new Date(NOW) });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('completeQuest', () => {
  it('saves a timestamped entry with coordinates and ends the quest', async () => {
    const entry = await completeQuest(input);

    expect(entry).toEqual({
      id: expect.any(Number),
      sidequestId: sidequest.id,
      title: sidequest.title,
      questDescription: sidequest.description,
      mountainRange: null,
      packId: null,
      photoPath: 'journal/photo.jpg',
      completedAt: NOW,
      latitude: 48.4,
      longitude: 17.3,
      note: 'Great sunset',
    });
    expect(await listEntries()).toEqual([entry]);
    expect(await getActiveQuest()).toBeNull();
    expect(importPhoto).toHaveBeenCalledWith('file:///cache/a.jpg', 'journal');
    expect(deleteQuietly).toHaveBeenCalledWith('file:///cache/a.jpg');
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  it('stores the chosen pack on the entry', async () => {
    const { lastInsertRowId: packId } = await db.runAsync(
      'INSERT INTO packs (name, created_at, updated_at) VALUES (?, ?, ?)',
      'Weekend', NOW, NOW,
    );

    const entry = await completeQuest({ ...input, packId });

    expect(entry.packId).toBe(packId);
    expect(await listEntries()).toEqual([entry]);
  });

  it('saves without coordinates', async () => {
    const entry = await completeQuest({ ...input, coords: null });

    expect(entry).toMatchObject({ latitude: null, longitude: null });
    expect(await listEntries()).toEqual([entry]);
  });

  it('stores a blank note as null and limits a long one', async () => {
    expect((await completeQuest({ ...input, note: '   ' })).note).toBeNull();
    const long = 'a'.repeat(MAX_NOTE_LENGTH + 5);
    expect((await completeQuest({ ...input, note: long })).note).toHaveLength(MAX_NOTE_LENGTH);
  });

  it('deletes the copied photo and keeps the quest when the write fails', async () => {
    jest.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('disk full'));

    await expect(completeQuest(input)).rejects.toThrow('disk full');

    expect(deletePhoto).toHaveBeenCalledWith('journal/photo.jpg');
    expect(deleteQuietly).not.toHaveBeenCalled();
    expect(await listEntries()).toEqual([]);
    expect(await getActiveQuest()).not.toBeNull();
  });

  it('writes nothing when the photo cannot be copied', async () => {
    jest.mocked(importPhoto).mockRejectedValueOnce(new Error('no space'));

    await expect(completeQuest(input)).rejects.toThrow('no space');

    expect(await listEntries()).toEqual([]);
    expect(await getActiveQuest()).not.toBeNull();
  });
});
