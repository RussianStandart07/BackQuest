import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { getActiveQuest } from '@/storage/questRepository';
import type { Db } from '@/storage/types';
import { useQuestStore } from '@/store/questStore';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const store = () => useQuestStore.getState();
const reset = () => useQuestStore.setState({ candidate: null, active: null, lastError: null });

/** Forgets everything in memory and loads it again, as after an app restart. */
async function restart() {
  reset();
  await store().hydrate();
}

let db: Db;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
  reset();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe('questStore', () => {
  it('generates a candidate without persisting it', async () => {
    store().generate();
    expect(store().candidate).not.toBeNull();
    expect(await getActiveQuest()).toBeNull();
  });

  it('rerolls to a different candidate every time', () => {
    // A constant rng would repeat the pick if the previous candidate were not excluded.
    jest.spyOn(Math, 'random').mockReturnValue(0);
    store().generate();
    for (let i = 0; i < 20; i += 1) {
      const previous = store().candidate?.id;
      store().reroll();
      expect(store().candidate?.id).not.toBe(previous);
    }
  });

  it('persists an accepted quest and restores it on hydrate', async () => {
    store().generate();
    const id = store().candidate?.id;

    expect(await store().accept()).toBe(true);
    const { active } = store();
    expect(active?.sidequestId).toBe(id);
    expect(store().candidate).toBeNull();

    await restart();
    expect(store().active).toEqual(active);
  });

  it('accepts nothing without a candidate', async () => {
    expect(await store().accept()).toBe(false);
    expect(await getActiveQuest()).toBeNull();
  });

  it('does not generate or reroll while a quest is active', async () => {
    store().generate();
    await store().accept();

    store().generate();
    store().reroll();
    expect(store().candidate).toBeNull();
  });

  it('abandons the quest in both the store and the database', async () => {
    store().generate();
    await store().accept();

    expect(await store().abandon()).toBe(true);
    expect(store().active).toBeNull();
    expect(await getActiveQuest()).toBeNull();
  });

  it('clearActive only clears the store', async () => {
    store().generate();
    await store().accept();

    store().clearActive();
    expect(store().active).toBeNull();
    expect(await getActiveQuest()).not.toBeNull();
  });

  it('leaves state unchanged and sets lastError when a write fails', async () => {
    const failNextWrite = () =>
      jest.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('locked'));
    store().generate();
    const { candidate } = store();

    failNextWrite();
    expect(await store().accept()).toBe(false);
    expect(store().candidate).toBe(candidate);
    expect(store().active).toBeNull();
    expect(store().lastError).not.toBeNull();

    await store().accept();
    const { active } = store();
    failNextWrite();
    expect(await store().abandon()).toBe(false);
    expect(store().active).toBe(active);
    expect(store().lastError).not.toBeNull();
  });

  it('reports a failed hydrate and rethrows so that bootstrap can retry', async () => {
    jest.spyOn(db, 'getFirstAsync').mockRejectedValueOnce(new Error('corrupt'));

    await expect(store().hydrate()).rejects.toThrow('corrupt');
    expect(store().lastError).toBe('Could not load your sidequest.');
  });
});
