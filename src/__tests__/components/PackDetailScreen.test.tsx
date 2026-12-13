import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { PackDetailScreen } from '@/screens/packs/PackDetailScreen';
import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { useGearStore } from '@/store/gearStore';
import { usePackStore } from '@/store/packStore';
import type { GearItem, PackItem } from '@/types';

import { createTestDb } from '../helpers/testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const gear = (id: number, price: number | null): GearItem => ({
  id,
  name: `Item ${id}`,
  brand: null,
  category: 'Shelter',
  weightGrams: 100,
  weightClass: 'Base Weight',
  notes: null,
  photoPath: null,
  price,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const row = (gearItemId: number, isPacked = false): PackItem => ({
  id: gearItemId,
  packId: 7,
  gearItemId,
  isPacked,
  addedAt: '2026-01-01T00:00:00.000Z',
});

beforeEach(() => {
  usePackStore.setState({
    packs: [{ id: 7, name: 'Weekend', description: null, notes: null, createdAt: '', updatedAt: '' }],
    rows: [row(1, true), row(2)],
  });
});

const navigation = { goBack: jest.fn(), replace: jest.fn(), isFocused: () => true };

const renderScreen = () => {
  const props = { navigation, route: { params: { packId: 7 } } };
  return render(
    <PackDetailScreen {...(props as unknown as ComponentProps<typeof PackDetailScreen>)} />,
  );
};

describe('PackDetailScreen value', () => {
  it('totals every item in the pack, packed or not, and nothing outside it', async () => {
    useGearStore.setState({ items: [gear(1, 100), gear(2, 49.9), gear(3, 500)] });
    await renderScreen();

    expect(screen.getByText('Pack value €149.90')).toBeOnTheScreen();
  });

  it('says how many items are priced when only some are', async () => {
    useGearStore.setState({ items: [gear(1, null), gear(2, 49.9)] });
    await renderScreen();

    expect(screen.getByText('Pack value €49.90 · 1 of 2 priced')).toBeOnTheScreen();
  });

  it('is hidden when no item in the pack has a price', async () => {
    useGearStore.setState({ items: [gear(1, null), gear(2, null), gear(3, 500)] });
    await renderScreen();

    expect(screen.queryByText(/Pack value/)).toBeNull();
  });
});

describe('PackDetailScreen search and filters', () => {
  beforeEach(() => {
    useGearStore.setState({
      items: [
        { ...gear(1, 10), name: 'Stan Kriváň', category: 'Shelter' },
        { ...gear(2, 20), name: 'Osprey 55', category: 'Backpack', notes: 'rain cover inside' },
      ],
    });
  });

  const shownNames = () =>
    ['Stan Kriváň', 'Osprey 55'].filter((name) => screen.queryByText(name) !== null);
  const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

  it('searches name and notes without diacritics and filters by category and status', async () => {
    await renderScreen();
    const search = screen.getByPlaceholderText('Search this pack');

    await fireEvent.changeText(search, 'krivan');
    expect(shownNames()).toEqual(['Stan Kriváň']);
    await fireEvent.changeText(search, 'rain');
    expect(shownNames()).toEqual(['Osprey 55']);
    await fireEvent.changeText(search, '');

    await press('Backpack');
    expect(shownNames()).toEqual(['Osprey 55']);
    await press('Packed');
    expect(shownNames()).toEqual([]);
    expect(screen.getByText('No matches')).toBeOnTheScreen();
    // The totals still cover the whole pack.
    expect(screen.getByText('Pack value €30.00')).toBeOnTheScreen();

    await press('Clear search and filters');
    expect(shownNames()).toEqual(['Stan Kriváň', 'Osprey 55']);
    await press('Unpacked');
    expect(shownNames()).toEqual(['Osprey 55']);
  });

  it('shows no filters for an empty pack', async () => {
    usePackStore.setState({ rows: [] });
    await renderScreen();

    expect(screen.queryByPlaceholderText('Search this pack')).toBeNull();
  });
});

describe('PackDetailScreen tools', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    const db = createTestDb();
    await migrate(db);
    __setDbForTests(db);
    await db.execAsync(`
      INSERT INTO gear_items (id, name, category, weight_grams, weight_class, created_at, updated_at)
        VALUES (1, 'Item 1', 'Shelter', 100, 'Base Weight', 'a', 'a');
      INSERT INTO packs (id, name, created_at, updated_at) VALUES (7, 'Weekend', 'a', 'a');
      INSERT INTO pack_items (pack_id, gear_item_id, is_packed, added_at) VALUES (7, 1, 1, 'a');
    `);
    useGearStore.setState({ items: [gear(1, null)] });
    await usePackStore.getState().hydrate();
  });

  const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

  it('duplicates the pack and opens the copy', async () => {
    await renderScreen();

    await press('Pack options');
    await press('Duplicate');

    const copy = usePackStore.getState().packs[1];
    expect(copy.name).toBe('Weekend (Copy)');
    expect(navigation.replace).toHaveBeenCalledWith('PackDetail', { packId: copy.id });
  });

  it('unchecks all only after asking, and offers it only with something packed', async () => {
    await renderScreen();
    await press('Pack options');
    await press('Uncheck all');

    expect(screen.getByText('Uncheck all?')).toBeOnTheScreen();
    expect(usePackStore.getState().rows[0].isPacked).toBe(true);
    await press('Uncheck all');

    expect(usePackStore.getState().rows[0].isPacked).toBe(false);
    await press('Pack options');
    expect(screen.queryByRole('button', { name: 'Uncheck all' })).toBeNull();
  });

  it('adds, edits and removes the notes', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByText('Add notes'));
    await fireEvent.changeText(screen.getByLabelText('Notes & reminders'), 'Buy fuel');
    await press('Save');

    expect(screen.getByText('Buy fuel')).toBeOnTheScreen();
    expect(usePackStore.getState().packs[0].notes).toBe('Buy fuel');

    await fireEvent.press(screen.getByText('Buy fuel'));
    await fireEvent.changeText(screen.getByLabelText('Notes & reminders'), '  ');
    await press('Save');

    expect(screen.getByText('Add notes')).toBeOnTheScreen();
    expect(usePackStore.getState().packs[0].notes).toBeNull();
  });
});
