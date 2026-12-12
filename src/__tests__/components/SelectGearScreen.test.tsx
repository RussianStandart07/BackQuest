import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { GEAR_CATEGORIES } from '@/constants/gear';
import { SelectGearScreen } from '@/screens/packs/SelectGearScreen';
import { useGearStore } from '@/store/gearStore';
import { usePackStore } from '@/store/packStore';
import { categoryColors } from '@/theme/colors';
import type { GearCategory, GearItem, PackItem } from '@/types';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const gear = (id: number, name: string, category: GearCategory): GearItem => ({
  id,
  name,
  brand: null,
  category,
  weightGrams: 100,
  weightClass: 'Base Weight',
  notes: null,
  photoPath: null, price: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const rows: PackItem[] = [
  { id: 1, packId: 7, gearItemId: 2, isPacked: true, addedAt: '2026-01-01T00:00:00.000Z' },
];
const setItemInPack = jest.fn(async () => true);
const navigation = { goBack: jest.fn() };

beforeEach(() => {
  jest.clearAllMocks();
  useGearStore.setState({
    items: [
      gear(1, 'Alpine stove', 'Cooking'),
      gear(2, 'Alpine tent', 'Shelter'),
      gear(3, 'Rucksack', 'Backpack'),
    ],
  });
  usePackStore.setState({ rows, setItemInPack });
});

const renderScreen = () => {
  const props = { navigation, route: { params: { packId: 7 } } };
  return render(
    <SelectGearScreen {...(props as unknown as ComponentProps<typeof SelectGearScreen>)} />,
  );
};

const shown = () =>
  ['Alpine stove', 'Alpine tent', 'Rucksack'].filter(
    (name) => screen.queryByRole('switch', { name }) !== null,
  );

describe('SelectGearScreen', () => {
  it('offers All and every category as chips with color dots', async () => {
    await renderScreen();

    expect(screen.getByRole('button', { name: 'All' })).toBeSelected();
    for (const category of GEAR_CATEGORIES) {
      expect(screen.getByRole('button', { name: category })).toBeOnTheScreen();
      expect(screen.getByTestId(`chip-dot-${category}`)).toHaveStyle({
        backgroundColor: categoryColors[category],
      });
    }
  });

  it('filters by category and search without changing the pack', async () => {
    await renderScreen();
    const search = screen.getByLabelText('Search gear');

    await fireEvent.press(screen.getByRole('button', { name: 'Backpack' }));
    expect(shown()).toEqual(['Rucksack']);

    await fireEvent.press(screen.getByRole('button', { name: 'All' }));
    await fireEvent.changeText(search, 'alpine');
    expect(shown()).toEqual(['Alpine stove', 'Alpine tent']);

    await fireEvent.press(screen.getByRole('button', { name: 'Shelter' }));
    expect(shown()).toEqual(['Alpine tent']);
    expect(screen.getByRole('switch', { name: 'Alpine tent' })).toHaveProp('value', true);

    await fireEvent.changeText(search, 'nothing like it');
    expect(shown()).toEqual([]);
    expect(screen.getByText('No matches')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Clear search and filters' }));
    expect(shown()).toEqual(['Alpine stove', 'Alpine tent', 'Rucksack']);
    expect(search).toHaveDisplayValue('');
    expect(setItemInPack).not.toHaveBeenCalled();
    expect(usePackStore.getState().rows).toBe(rows);
  });
});
