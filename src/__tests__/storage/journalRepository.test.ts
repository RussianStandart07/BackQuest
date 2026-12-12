import { __setDbForTests } from '@/storage/database';
import {
  createEntry,
  deleteEntry,
  getEntry,
  insertEntryAndClearActiveQuest,
  listEntries,
  updateEntry,
} from '@/storage/journalRepository';
import { migrate } from '@/storage/migrations';
import { createPack } from '@/storage/packRepository';
import { getActiveQuest, setActiveQuest } from '@/storage/questRepository';
import type { Db } from '@/storage/types';
import type { JournalEntryInput } from '@/types';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const entry: JournalEntryInput = {
  sidequestId: 'q-001',
  title: 'Ridge Supper',
  questDescription: 'Cook a full hot meal on your overnight.',
  mountainRange: null,
  packId: null,
  photoPath: 'journal/1-abcd.jpg',
  completedAt: '2026-07-14T09:05:00.000Z',
  latitude: 48.4,
  longitude: 17.3,
  note: 'Windy',
};

let db: Db;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
});

describe('journalRepository', () => {
  it('stores the snapshot fields and ends the active quest', async () => {
    await setActiveQuest('q-001', '2026-07-13T08:00:00.000Z');

    const saved = await insertEntryAndClearActiveQuest(entry);

    expect(saved).toEqual({ ...entry, id: expect.any(Number) });
    expect(await getEntry(saved.id)).toEqual(saved);
    expect(await listEntries()).toEqual([saved]);
    expect(await getActiveQuest()).toBeNull();
  });

  it('stores missing coordinates and note as null', async () => {
    const saved = await insertEntryAndClearActiveQuest({
      ...entry,
      latitude: null,
      longitude: null,
      note: null,
    });

    expect(await getEntry(saved.id)).toMatchObject({ latitude: null, longitude: null, note: null });
  });

  it('creates a standalone entry without a photo or quest, keeping the active quest', async () => {
    await setActiveQuest('q-001', '2026-07-13T08:00:00.000Z');
    const standalone: JournalEntryInput = {
      ...entry,
      sidequestId: null,
      title: 'Evening walk',
      questDescription: null,
      mountainRange: 'Malé Karpaty',
      photoPath: null,
      latitude: null,
      longitude: null,
      note: null,
    };

    const saved = await createEntry(standalone);

    expect(saved).toEqual({ ...standalone, id: expect.any(Number) });
    expect(await listEntries()).toEqual([saved]);
    expect(await getActiveQuest()).not.toBeNull();
  });

  it('updates every editable field', async () => {
    const pack = await createPack({ name: 'Weekend', description: null });
    const { id } = await createEntry(entry);
    const changed: JournalEntryInput = {
      sidequestId: 'q-002',
      title: 'Renamed',
      questDescription: 'Another description.',
      mountainRange: 'Tribeč',
      packId: pack.id,
      photoPath: 'journal/2-ffff.jpg',
      completedAt: '2026-06-01T08:00:00.000Z',
      latitude: 49,
      longitude: 20,
      note: 'Rain',
    };

    expect(await updateEntry(id, changed)).toEqual({ ...changed, id });
    expect(await getEntry(id)).toEqual({ ...changed, id });
  });

  it('rejects an update of an unknown entry', async () => {
    await expect(updateEntry(42, entry)).rejects.toThrow('does not exist');
    expect(await listEntries()).toEqual([]);
  });

  it('deletes only the given entry', async () => {
    const first = await createEntry(entry);
    const second = await createEntry(entry);

    await deleteEntry(first.id);

    expect(await listEntries()).toEqual([second]);
  });

  it('returns null for an unknown entry', async () => {
    expect(await getEntry(42)).toBeNull();
  });

  it('lists the newest entry first', async () => {
    for (const completedAt of [
      '2026-07-02T10:00:00.000Z',
      '2026-07-03T10:00:00.000Z',
      '2026-07-01T10:00:00.000Z',
    ]) {
      await insertEntryAndClearActiveQuest({ ...entry, completedAt });
    }

    expect((await listEntries()).map((item) => item.completedAt.slice(8, 10))).toEqual([
      '03',
      '02',
      '01',
    ]);
  });

  it('keeps the quest and writes no entry when clearing the quest fails', async () => {
    await setActiveQuest('q-001', '2026-07-13T08:00:00.000Z');
    await db.execAsync(
      `CREATE TRIGGER fail_clear BEFORE DELETE ON active_quest
       BEGIN SELECT RAISE(ABORT, 'forced failure'); END`,
    );

    await expect(insertEntryAndClearActiveQuest(entry)).rejects.toThrow('forced failure');

    expect(await listEntries()).toEqual([]);
    expect(await getActiveQuest()).not.toBeNull();
  });
});
