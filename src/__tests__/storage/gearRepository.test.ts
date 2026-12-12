import { __setDbForTests } from '@/storage/database';
import { createGear, deleteGear, listGear, updateGear } from '@/storage/gearRepository';
import { migrate } from '@/storage/migrations';
import type { GearInput } from '@/types';

import { createTestDb } from '../helpers/testDb';

// database.ts imports the native module; these tests only ever use an injected connection.
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const tent: GearInput = {
  name: 'Tent',
  brand: 'Acme',
  category: 'Shelter',
  weightGrams: 1170,
  weightClass: 'Base Weight',
  notes: 'Two person',
  photoPath: 'gear/1-abcd.jpg',
  price: 149.9,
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

describe('gearRepository', () => {
  it('creates an item with an id and timestamps', async () => {
    const item = await createGear(tent);
    expect(item).toEqual({
      ...tent,
      id: expect.any(Number),
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-01T10:00:00.000Z',
    });
  });

  it('lists stored items, including optional fields', async () => {
    const created = await createGear(tent);
    const bare = await createGear({
      ...tent,
      name: 'Spoon',
      brand: null,
      notes: null,
      photoPath: null,
      price: null,
    });
    expect(await listGear()).toEqual([bare, created]);
  });

  it('orders by name without regard to case', async () => {
    for (const name of ['stove', 'Axe', 'Bag', 'axe 2']) {
      await createGear({ ...tent, name });
    }
    expect((await listGear()).map((item) => item.name)).toEqual(['Axe', 'axe 2', 'Bag', 'stove']);
  });

  it('updates fields and updatedAt, keeping createdAt', async () => {
    const created = await createGear(tent);
    jest.setSystemTime(new Date('2026-02-02T12:00:00.000Z'));

    const changes: GearInput = {
      name: 'Tarp',
      brand: null,
      category: 'Other',
      weightGrams: 400,
      weightClass: 'Worn',
      notes: null,
      photoPath: null,
      price: 0,
    };
    const updated = await updateGear(created.id, changes);

    expect(updated).toEqual({
      ...changes,
      id: created.id,
      createdAt: created.createdAt,
      updatedAt: '2026-02-02T12:00:00.000Z',
    });
    expect(await listGear()).toEqual([updated]);
  });

  it('changes and clears the price', async () => {
    const { id } = await createGear(tent);

    await updateGear(id, { ...tent, price: 1249.99 });
    expect((await listGear())[0].price).toBe(1249.99);

    await updateGear(id, { ...tent, price: null });
    expect((await listGear())[0].price).toBeNull();
  });

  it('rejects an update of a missing item', async () => {
    await expect(updateGear(999, tent)).rejects.toThrow('does not exist');
  });

  it('deletes the row', async () => {
    const keep = await createGear({ ...tent, name: 'Keep' });
    const drop = await createGear(tent);
    await deleteGear(drop.id);
    expect(await listGear()).toEqual([keep]);
  });

  it('surfaces database errors for invalid data', async () => {
    await expect(createGear({ ...tent, weightGrams: 0 })).rejects.toThrow(/CHECK/);
    await expect(createGear({ ...tent, name: '  ' })).rejects.toThrow(/CHECK/);
    await expect(createGear({ ...tent, price: -1 })).rejects.toThrow(/CHECK/);
    expect(await listGear()).toEqual([]);
  });
});
