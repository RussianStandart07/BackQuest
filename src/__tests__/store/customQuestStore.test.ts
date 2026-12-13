import { entryPlace, offeredQuests, questById, SIDEQUEST_POOL } from '@/data/sidequests';
import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { useCustomQuestStore } from '@/store/customQuestStore';
import { useQuestStore } from '@/store/questStore';
import type { JournalEntry } from '@/types';

import { questInput } from '../helpers/customQuestFixtures';
import { createTestDb } from '../helpers/testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const store = () => useCustomQuestStore.getState();
const quests = () => useQuestStore.getState();
const entry = (sidequestId: string) => ({ sidequestId, mountainRange: null }) as JournalEntry;

let db: ReturnType<typeof createTestDb>;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
  useCustomQuestStore.setState({ quests: [], lastError: null });
  useQuestStore.setState({ candidate: null, active: null, lastError: null });
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

/** Generates the last quest of the pool, which is the newest custom one. */
function generateLast() {
  jest.spyOn(Math, 'random').mockReturnValue(0.999999);
  quests().generate();
}

describe('customQuestStore', () => {
  it('creates, updates and restores quests after a restart', async () => {
    expect(await store().create(questInput())).toBe(true);
    expect(await store().update('c-1', questInput({ title: 'Renamed' }))).toBe(true);
    const saved = store().quests;

    useCustomQuestStore.setState({ quests: [] });
    await store().hydrate();

    expect(store().quests).toEqual(saved);
    expect(saved[0].title).toBe('Renamed');
  });

  it('leaves the state unchanged when a write fails', async () => {
    jest.spyOn(db, 'runAsync').mockRejectedValue(new Error('disk full'));

    expect(await store().create(questInput())).toBe(false);

    expect(store().quests).toEqual([]);
    expect(store().lastError).toBe('Could not save the sidequest.');
  });

  it('resolves a deleted quest but does not offer it', async () => {
    await store().create(questInput());

    expect(await store().remove('c-1')).toBe(true);

    const all = store().quests;
    expect(questById('c-1', all)?.title).toBe('My ridge');
    expect(entryPlace(entry('c-1'), all)).toEqual({
      mountainRange: 'Home Hills',
      region: 'Higher Ranges',
    });
    expect(offeredQuests(all)).toEqual(SIDEQUEST_POOL);
  });

  it('refuses to delete the active quest', async () => {
    await store().create(questInput());
    generateLast();
    await quests().accept();

    expect(await store().remove('c-1')).toBe(false);

    expect(store().lastError).toMatch(/Abandon it first/);
    expect(store().quests[0].deletedAt).toBeNull();
  });
});

describe('the generator', () => {
  it('includes custom quests', async () => {
    await store().create(questInput());

    generateLast();

    expect(quests().candidate?.id).toBe('c-1');
  });

  it('excludes deleted quests', async () => {
    await store().create(questInput());
    await store().remove('c-1');

    generateLast();

    expect(quests().candidate?.id).toBe('q-035');
  });

  it('keeps the candidate in step with an edit and drops it on delete', async () => {
    await store().create(questInput());
    generateLast();

    await store().update('c-1', questInput({ title: 'Renamed' }));
    expect(quests().candidate?.title).toBe('Renamed');

    await store().remove('c-1');
    expect(quests().candidate).toBeNull();
  });
});
