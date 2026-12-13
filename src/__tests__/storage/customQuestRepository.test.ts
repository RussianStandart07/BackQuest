import {
  createCustomQuest,
  deleteCustomQuest,
  listCustomQuests,
  updateCustomQuest,
} from '@/storage/customQuestRepository';
import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { setActiveQuest } from '@/storage/questRepository';

import { questInput } from '../helpers/customQuestFixtures';
import { createTestDb } from '../helpers/testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

beforeEach(async () => {
  const db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
});

describe('customQuestRepository', () => {
  it('creates quests with ids from the row and reads every field back', async () => {
    const first = await createCustomQuest(questInput());
    const second = await createCustomQuest(questInput({ title: 'Other', distanceKm: 0.1 }));

    expect(first).toEqual({
      ...questInput(),
      id: 'c-1',
      custom: true,
      theme: null,
      place: null,
      note: null,
      deletedAt: null,
    });
    expect(second.id).toBe('c-2');
    expect(await listCustomQuests()).toEqual([first, second]);
  });

  it('updates a quest', async () => {
    const { id } = await createCustomQuest(questInput());

    const saved = await updateCustomQuest(id, questInput({ title: 'New name', days: 30 }));

    expect(saved).toMatchObject({ id, title: 'New name', days: 30 });
    expect(await listCustomQuests()).toEqual([saved]);
  });

  it('keeps the row of a deleted quest and does not update it any more', async () => {
    const { id } = await createCustomQuest(questInput());

    const deletedAt = await deleteCustomQuest(id);

    expect(await listCustomQuests()).toMatchObject([{ id, title: 'My ridge', deletedAt }]);
    await expect(updateCustomQuest(id, questInput())).rejects.toThrow('does not exist');
    await expect(deleteCustomQuest(id)).rejects.toThrow('does not exist');
  });

  it('does not delete the active quest', async () => {
    const { id } = await createCustomQuest(questInput());
    await setActiveQuest(id, '2026-01-01T00:00:00.000Z');

    expect(await deleteCustomQuest(id)).toBeNull();

    expect((await listCustomQuests())[0].deletedAt).toBeNull();
  });

  it('rejects the id of a bundled quest', async () => {
    await expect(deleteCustomQuest('q-001')).rejects.toThrow('not a custom sidequest');
    await expect(updateCustomQuest('q-001', questInput())).rejects.toThrow();
  });
});
