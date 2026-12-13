import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { listPackItems, listPacks } from '@/storage/packRepository';
import type { Db } from '@/storage/types';
import { useGearStore } from '@/store/gearStore';
import { useJournalStore } from '@/store/journalStore';
import { usePackStore } from '@/store/packStore';
import type { GearInput } from '@/types';
import { summarizePack } from '@/utils/packSummary';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('@/storage/photoStorage', () => ({
  importPhoto: jest.fn(),
  deletePhoto: jest.fn(),
  deleteQuietly: jest.fn(),
}));

const tent: GearInput = {
  name: 'Tent',
  brand: null,
  category: 'Shelter',
  weightGrams: 1200,
  weightClass: 'Base Weight',
  notes: null,
  photoPath: null,
  price: null,
};

const store = () => usePackStore.getState();
const rowsOf = (packId: number) => store().rows.filter((row) => row.packId === packId);

/** Forgets everything in memory and loads it again, as after an app restart. */
async function restart() {
  usePackStore.setState({ packs: [], rows: [], lastError: null });
  await store().hydrate();
}

let db: Db;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
  useGearStore.setState({ items: [], lastError: null });
  usePackStore.setState({ packs: [], rows: [], lastError: null });
  useJournalStore.setState({ entries: [], lastError: null });
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

/** Two packs and two gear items. */
async function seed() {
  await useGearStore.getState().add(tent);
  await useGearStore.getState().add({ ...tent, name: 'Axe', weightGrams: 800 });
  await store().create({ name: 'Weekend', description: null });
  await store().create({ name: 'Alps', description: 'Summer' });
  const [axe, tentItem] = useGearStore.getState().items;
  const [a, b] = store().packs;
  return { a: a.id, b: b.id, axe: axe.id, tent: tentItem.id };
}

describe('packStore', () => {
  it('creates, updates and removes packs, matching the database', async () => {
    const { a } = await seed();

    expect(await store().update(a, { name: 'Week', description: 'Long' })).toBe(true);
    expect(store().packs.map((pack) => pack.name)).toEqual(['Week', 'Alps']);
    expect(await listPacks()).toEqual(store().packs);

    expect(await store().remove(a)).toBe(true);
    expect(store().packs.map((pack) => pack.name)).toEqual(['Alps']);
    expect(await listPacks()).toEqual(store().packs);
  });

  it('keeps independent items and packed state per pack, also after hydrate', async () => {
    const ids = await seed();
    await store().setItemInPack(ids.a, ids.tent, true);
    await store().setItemInPack(ids.a, ids.axe, true);
    await store().setItemInPack(ids.b, ids.tent, true);

    expect(await store().togglePacked(ids.a, ids.tent)).toBe(true);

    const check = () => {
      expect(rowsOf(ids.a).map((row) => [row.gearItemId, row.isPacked])).toEqual([
        [ids.tent, true],
        [ids.axe, false],
      ]);
      expect(rowsOf(ids.b).map((row) => [row.gearItemId, row.isPacked])).toEqual([
        [ids.tent, false],
      ]);
    };
    check();
    await restart();
    check();
  });

  it('toggles back and removes a single membership', async () => {
    const ids = await seed();
    await store().setItemInPack(ids.a, ids.tent, true);
    await store().setItemInPack(ids.a, ids.tent, true);
    expect(rowsOf(ids.a)).toHaveLength(1);

    await store().togglePacked(ids.a, ids.tent);
    await store().togglePacked(ids.a, ids.tent);
    expect(rowsOf(ids.a)[0].isPacked).toBe(false);

    await store().setItemInPack(ids.a, ids.tent, false);
    expect(store().rows).toEqual([]);
    expect(await listPackItems()).toEqual([]);
  });

  it('removes only the rows of a removed pack', async () => {
    const ids = await seed();
    await store().setItemInPack(ids.a, ids.tent, true);
    await store().setItemInPack(ids.b, ids.axe, true);

    await store().remove(ids.a);

    expect(store().rows).toEqual(rowsOf(ids.b));
    expect(store().rows).toHaveLength(1);
    expect(await listPackItems()).toEqual(store().rows);
    expect(useGearStore.getState().items).toHaveLength(2);
  });

  it('unlinks the journal entries of a removed pack, and only those', async () => {
    const ids = await seed();
    const entry = {
      sidequestId: null,
      title: 'Trip',
      questDescription: null,
      mountainRange: null,
      photoPath: null,
      completedAt: '2026-07-01T10:00:00.000Z',
      latitude: null,
      longitude: null,
      note: null,
    };
    await useJournalStore.getState().create({ ...entry, packId: ids.a });
    await useJournalStore.getState().create({ ...entry, packId: ids.b });

    await store().remove(ids.a);

    const packIds = () => useJournalStore.getState().entries.map((item) => item.packId);
    expect(packIds()).toEqual([ids.b, null]);
    await useJournalStore.getState().hydrate();
    expect(packIds()).toEqual([ids.b, null]);
  });

  it('loses a deleted gear item from every pack', async () => {
    const ids = await seed();
    await store().setItemInPack(ids.a, ids.tent, true);
    await store().setItemInPack(ids.a, ids.axe, true);
    await store().setItemInPack(ids.b, ids.tent, true);

    await useGearStore.getState().remove(ids.tent);

    expect(store().rows.map((row) => row.gearItemId)).toEqual([ids.axe]);
    expect(await listPackItems()).toEqual(store().rows);
  });

  it('follows an edited gear weight in every pack', async () => {
    const ids = await seed();
    await store().setItemInPack(ids.a, ids.tent, true);
    await store().setItemInPack(ids.b, ids.tent, true);

    await useGearStore.getState().update(ids.tent, { ...tent, weightGrams: 900 });

    const planned = (packId: number) =>
      summarizePack(rowsOf(packId), useGearStore.getState().items).plannedGrams;
    expect([planned(ids.a), planned(ids.b)]).toEqual([900, 900]);
  });

  it('leaves state unchanged and sets lastError when a write fails', async () => {
    const ids = await seed();
    await store().setItemInPack(ids.a, ids.tent, true);
    const { packs, rows } = store();

    const expectFailure = async (action: Promise<boolean>) => {
      expect(await action).toBe(false);
      expect(store().packs).toBe(packs);
      expect(store().rows).toBe(rows);
      expect(store().lastError).not.toBeNull();
      usePackStore.setState({ lastError: null });
    };
    const failNextWrite = () =>
      jest.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('locked'));

    await expectFailure(store().create({ name: ' ', description: null }));
    await expectFailure(store().update(999, { name: 'Ghost', description: null }));
    await expectFailure(store().setItemInPack(999, ids.tent, true));
    await expectFailure(store().togglePacked(ids.b, ids.tent));
    failNextWrite();
    await expectFailure(store().remove(ids.a));
    failNextWrite();
    await expectFailure(store().setItemInPack(ids.a, ids.tent, false));
    failNextWrite();
    await expectFailure(store().togglePacked(ids.a, ids.tent));
  });

  it('reports a failed hydrate and rethrows so that bootstrap can retry', async () => {
    jest.spyOn(db, 'getAllAsync').mockRejectedValueOnce(new Error('corrupt'));

    await expect(store().hydrate()).rejects.toThrow('corrupt');
    expect(store().lastError).toBe('Could not load your packs.');
  });
});

describe('packStore pack tools', () => {
  /** One pack with one packed item. */
  async function packedPack(): Promise<number> {
    await useGearStore.getState().add(tent);
    const gearId = useGearStore.getState().items[0].id;
    await store().create({ name: 'Weekend', description: null });
    const packId = store().packs[0].id;
    await store().setItemInPack(packId, gearId, true);
    await store().togglePacked(packId, gearId);
    return packId;
  }

  it('adds the copy to the state, as a restart would load it', async () => {
    const packId = await packedPack();

    const copyId = await store().duplicate(packId);

    expect(rowsOf(copyId!)).toMatchObject([{ isPacked: false }]);
    const { packs, rows } = store();
    await restart();
    expect(store().packs).toEqual(packs);
    expect(store().rows).toEqual(rows);
  });

  it('unchecks all and saves notes', async () => {
    const packId = await packedPack();

    expect(await store().uncheckAll(packId)).toBe(true);
    expect(await store().setNotes(packId, '  Buy fuel  ')).toBe(true);

    expect(rowsOf(packId)).toMatchObject([{ isPacked: false }]);
    expect(store().packs[0].notes).toBe('Buy fuel');
    await restart();
    expect(rowsOf(packId)).toMatchObject([{ isPacked: false }]);
    expect(store().packs[0].notes).toBe('Buy fuel');

    await store().setNotes(packId, '   ');
    expect((await listPacks())[0].notes).toBeNull();
  });

  it('leaves the state unchanged when a write fails', async () => {
    const packId = await packedPack();
    const { packs, rows } = store();
    jest.spyOn(db, 'runAsync').mockRejectedValue(new Error('disk full'));

    expect(await store().duplicate(packId)).toBeNull();
    expect(await store().uncheckAll(packId)).toBe(false);
    expect(await store().setNotes(packId, 'x')).toBe(false);

    expect(store().packs).toBe(packs);
    expect(store().rows).toBe(rows);
    expect(store().lastError).toBe('Could not save the notes.');
  });

  it('rejects notes over 500 characters', async () => {
    const packId = await packedPack();

    expect(await store().setNotes(packId, 'x'.repeat(501))).toBe(false);
    expect((await listPacks())[0].notes).toBeNull();
  });
});
