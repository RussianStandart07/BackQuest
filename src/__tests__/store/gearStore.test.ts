import { __setDbForTests } from '@/storage/database';
import { listGear } from '@/storage/gearRepository';
import { migrate } from '@/storage/migrations';
import { deletePhoto, deleteQuietly, importPhoto } from '@/storage/photoStorage';
import type { Db } from '@/storage/types';
import { useGearStore } from '@/store/gearStore';
import { usePackStore } from '@/store/packStore';
import type { GearInput } from '@/types';
import { computeWeightSummary } from '@/utils/weight';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('@/storage/photoStorage', () => ({
  importPhoto: jest.fn(),
  deletePhoto: jest.fn(),
  deleteQuietly: jest.fn(),
}));

const mockImport = jest.mocked(importPhoto);
const mockDelete = jest.mocked(deletePhoto);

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
/** Rejected by the CHECK constraint, to force a failing write. */
const invalid: GearInput = { ...tent, weightGrams: 0 };

const store = () => useGearStore.getState();
const summary = () => computeWeightSummary(store().items);

let db: Db;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
  useGearStore.setState({ items: [], lastError: null });
  usePackStore.setState({ packs: [], rows: [], lastError: null });
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  let count = 0;
  mockImport.mockImplementation(async () => `gear/photo-${++count}.jpg`);
});

describe('gearStore', () => {
  it('adds, updates and removes items, keeping them ordered by name', async () => {
    expect(await store().add(tent)).toBe(true);
    expect(await store().add({ ...tent, name: 'axe' })).toBe(true);
    expect(store().items.map((item) => item.name)).toEqual(['axe', 'Tent']);

    const { id } = store().items[0];
    expect(await store().update(id, { ...tent, name: 'Zip bag' })).toBe(true);
    expect(store().items.map((item) => item.name)).toEqual(['Tent', 'Zip bag']);

    expect(await store().remove(id)).toBe(true);
    expect(store().items.map((item) => item.name)).toEqual(['Tent']);
    expect(await listGear()).toEqual(store().items);
  });

  it('keeps the weight summary correct after add, update and remove', async () => {
    await store().add(tent);
    await store().add({ ...tent, name: 'Food', weightGrams: 500, weightClass: 'Consumable' });
    expect(summary()).toMatchObject({ base: 1200, consumable: 500, total: 1700 });

    const id = store().items.find((item) => item.name === 'Tent')!.id;
    await store().update(id, { ...tent, weightGrams: 900, weightClass: 'Worn' });
    expect(summary()).toMatchObject({ base: 0, worn: 900, total: 1400 });

    await store().remove(id);
    expect(summary()).toMatchObject({ worn: 0, total: 500 });
  });

  it('imports a new photo, stores its path and clears the cache file', async () => {
    await store().add(tent, 'file:///cache/a.jpg');

    expect(mockImport).toHaveBeenCalledWith('file:///cache/a.jpg', 'gear');
    expect(store().items[0].photoPath).toBe('gear/photo-1.jpg');
    expect(deleteQuietly).toHaveBeenCalledWith('file:///cache/a.jpg');
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('leaves state unchanged and deletes the new photo when add fails', async () => {
    expect(await store().add(invalid, 'file:///cache/a.jpg')).toBe(false);

    expect(store().items).toEqual([]);
    expect(store().lastError).toBe('Could not save the item.');
    expect(mockDelete).toHaveBeenCalledWith('gear/photo-1.jpg');
    expect(deleteQuietly).not.toHaveBeenCalled();
  });

  it('keeps the old photo and deletes the new one when update fails', async () => {
    await store().add(tent, 'file:///cache/a.jpg');
    const before = store().items;

    const ok = await store().update(before[0].id, invalid, 'file:///cache/b.jpg');

    expect(ok).toBe(false);
    expect(store().items).toBe(before);
    expect(store().lastError).not.toBeNull();
    expect(mockDelete.mock.calls).toEqual([['gear/photo-2.jpg']]);
  });

  it('does not write anything when the photo cannot be imported', async () => {
    mockImport.mockRejectedValueOnce(new Error('disk full'));

    expect(await store().add(tent, 'file:///cache/a.jpg')).toBe(false);

    expect(await listGear()).toEqual([]);
    expect(store().lastError).not.toBeNull();
  });

  it('keeps the photo of an unchanged item', async () => {
    await store().add(tent, 'file:///cache/a.jpg');
    const [item] = store().items;

    await store().update(item.id, { ...tent, name: 'Tarp', photoPath: item.photoPath });

    expect(store().items[0].photoPath).toBe('gear/photo-1.jpg');
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('removes the old photo when it is replaced', async () => {
    await store().add(tent, 'file:///cache/a.jpg');
    const [item] = store().items;

    await store().update(item.id, { ...tent, photoPath: item.photoPath }, 'file:///cache/b.jpg');

    expect(store().items[0].photoPath).toBe('gear/photo-2.jpg');
    expect(mockDelete.mock.calls).toEqual([['gear/photo-1.jpg']]);
  });

  it('removes the old photo when it is removed from the item', async () => {
    await store().add(tent, 'file:///cache/a.jpg');

    await store().update(store().items[0].id, tent);

    expect(store().items[0].photoPath).toBeNull();
    expect(mockDelete.mock.calls).toEqual([['gear/photo-1.jpg']]);
  });

  it('removes the photo when the item is deleted', async () => {
    await store().add(tent, 'file:///cache/a.jpg');

    await store().remove(store().items[0].id);

    expect(mockDelete.mock.calls).toEqual([['gear/photo-1.jpg']]);
  });

  it('keeps the item and its photo when delete fails', async () => {
    await store().add(tent, 'file:///cache/a.jpg');
    const before = store().items;
    jest.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('locked'));

    expect(await store().remove(before[0].id)).toBe(false);

    expect(store().items).toBe(before);
    expect(store().lastError).toBe('Could not delete the item.');
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('drops a deleted item from every pack, but not when the delete fails', async () => {
    await store().add(tent);
    const [item] = store().items;
    await usePackStore.getState().create({ name: 'Weekend', description: null });
    const [pack] = usePackStore.getState().packs;
    await usePackStore.getState().setItemInPack(pack.id, item.id, true);
    const before = usePackStore.getState().rows;

    jest.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('locked'));
    await store().remove(item.id);
    expect(usePackStore.getState().rows).toBe(before);

    await store().remove(item.id);
    expect(usePackStore.getState().rows).toEqual([]);
  });

  it('restores the same items on hydrate (restart)', async () => {
    await store().add(tent, 'file:///cache/a.jpg');
    await store().add({ ...tent, name: 'Axe', brand: 'Acme', notes: 'Sharp' });
    const before = store().items;

    useGearStore.setState({ items: [], lastError: null });
    await store().hydrate();

    expect(store().items).toEqual(before);
  });

  it('reports a failed hydrate and rethrows so that bootstrap can retry', async () => {
    jest.spyOn(db, 'getAllAsync').mockRejectedValueOnce(new Error('corrupt'));

    await expect(store().hydrate()).rejects.toThrow('corrupt');
    expect(store().lastError).toBe('Could not load your gear.');
  });
});
