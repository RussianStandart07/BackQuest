import { __setDbForTests } from '@/storage/database';
import { createGear, deleteGear } from '@/storage/gearRepository';
import { migrate } from '@/storage/migrations';
import {
  addItem,
  createPack,
  deletePack,
  listPackItems,
  listPacks,
  removeItem,
  setPacked,
  updatePack,
} from '@/storage/packRepository';
import type { GearInput } from '@/types';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const tent: GearInput = {
  name: 'Tent',
  brand: null,
  category: 'Shelter',
  weightGrams: 1170,
  weightClass: 'Base Weight',
  notes: null,
  photoPath: null,
  price: null,
};

beforeEach(async () => {
  const db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-01-01T10:00:00.000Z'));
});

afterEach(() => {
  jest.useRealTimers();
});

const weekend = { name: 'Weekend', description: 'Two nights' };

describe('packRepository', () => {
  it('creates packs and lists them oldest first', async () => {
    const first = await createPack(weekend);
    jest.setSystemTime(new Date('2026-01-02T10:00:00.000Z'));
    const second = await createPack({ name: 'Alps', description: null });

    expect(first).toEqual({
      ...weekend,
      id: expect.any(Number),
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-01T10:00:00.000Z',
    });
    expect(await listPacks()).toEqual([first, second]);
  });

  it('persists an update, keeping createdAt', async () => {
    const created = await createPack(weekend);
    jest.setSystemTime(new Date('2026-02-02T12:00:00.000Z'));

    const updated = await updatePack(created.id, { name: 'Week', description: null });

    expect(updated).toEqual({
      id: created.id,
      name: 'Week',
      description: null,
      createdAt: created.createdAt,
      updatedAt: '2026-02-02T12:00:00.000Z',
    });
    expect(await listPacks()).toEqual([updated]);
  });

  it('rejects an update of a missing pack and a blank name', async () => {
    await expect(updatePack(999, weekend)).rejects.toThrow('does not exist');
    await expect(createPack({ name: '  ', description: null })).rejects.toThrow(/CHECK/);
    expect(await listPacks()).toEqual([]);
  });

  it('adds an item only once and keeps its packed state', async () => {
    const pack = await createPack(weekend);
    const gear = await createGear(tent);

    const added = await addItem(pack.id, gear.id);
    await setPacked(pack.id, gear.id, true);
    const again = await addItem(pack.id, gear.id);

    expect(added).toMatchObject({ packId: pack.id, gearItemId: gear.id, isPacked: false });
    expect(again).toEqual({ ...added, isPacked: true });
    expect(await listPackItems()).toEqual([again]);
  });

  it('rejects an item for a missing pack or gear item', async () => {
    const pack = await createPack(weekend);
    const gear = await createGear(tent);

    await expect(addItem(999, gear.id)).rejects.toThrow(/FOREIGN KEY/);
    await expect(addItem(pack.id, 999)).rejects.toThrow(/FOREIGN KEY/);
    await expect(setPacked(pack.id, gear.id, true)).rejects.toThrow('is not in pack');
    expect(await listPackItems()).toEqual([]);
  });

  it('keeps packed state separate per pack', async () => {
    const a = await createPack(weekend);
    const b = await createPack({ name: 'Alps', description: null });
    const gear = await createGear(tent);
    await addItem(a.id, gear.id);
    await addItem(b.id, gear.id);

    await setPacked(a.id, gear.id, true);
    expect((await listPackItems()).map((item) => item.isPacked)).toEqual([true, false]);

    await setPacked(a.id, gear.id, false);
    expect((await listPackItems()).map((item) => item.isPacked)).toEqual([false, false]);
  });

  it('removes an item from one pack only', async () => {
    const a = await createPack(weekend);
    const b = await createPack({ name: 'Alps', description: null });
    const gear = await createGear(tent);
    await addItem(a.id, gear.id);
    const kept = await addItem(b.id, gear.id);

    await removeItem(a.id, gear.id);

    expect(await listPackItems()).toEqual([kept]);
  });

  it('cascades a pack delete and a gear delete to the memberships', async () => {
    const a = await createPack(weekend);
    const b = await createPack({ name: 'Alps', description: null });
    const gear = await createGear(tent);
    const stove = await createGear({ ...tent, name: 'Stove' });
    await addItem(a.id, gear.id);
    await addItem(b.id, gear.id);
    const kept = await addItem(b.id, stove.id);

    await deletePack(a.id);
    expect(await listPacks()).toEqual([b]);
    expect((await listPackItems()).map((item) => item.packId)).toEqual([b.id, b.id]);

    await deleteGear(gear.id);
    expect(await listPackItems()).toEqual([kept]);
  });
});
