import { fireEvent, render, screen } from '@testing-library/react-native';

import { GearLockerScreen } from '@/screens/gear/GearLockerScreen';
import { useGearStore } from '@/store/gearStore';
import type { GearCategory, GearItem } from '@/types';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));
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
  photoPath: null,
  price: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

beforeEach(() => {
  useGearStore.setState({
    items: [
      gear(1, 'Alpine stove', 'Cooking'),
      gear(2, 'Alpine tent', 'Shelter'),
      gear(3, 'Pot', 'Cooking'),
    ],
  });
});

const shown = () =>
  ['Alpine stove', 'Alpine tent', 'Pot'].filter((name) => screen.queryByText(name) !== null);

/** Gives the first items these prices and leaves the rest without one. */
const setPrices = (...prices: number[]) =>
  useGearStore.setState({
    items: useGearStore
      .getState()
      .items.map((item, index) => ({ ...item, price: prices[index] ?? null })),
  });

describe('GearLockerScreen', () => {
  it('shows the value of all gear, whatever the filters say', async () => {
    setPrices(100, 49.9, 0);
    await render(<GearLockerScreen />);

    await fireEvent.changeText(screen.getByLabelText('Search gear'), 'pot');

    expect(screen.getByText('Gear value €149.90')).toBeOnTheScreen();
  });

  it('says how many items are priced when only some are', async () => {
    setPrices(100);
    await render(<GearLockerScreen />);

    expect(screen.getByText('Gear value €100.00 · 1 of 3 priced')).toBeOnTheScreen();
  });

  it('hides the value when no item has a price', async () => {
    await render(<GearLockerScreen />);

    expect(screen.queryByText(/Gear value/)).toBeNull();
  });

  it('filters by search and category together, and clears both from "No matches"', async () => {
    await render(<GearLockerScreen />);
    expect(shown()).toEqual(['Alpine stove', 'Alpine tent', 'Pot']);
    const search = screen.getByLabelText('Search gear');

    await fireEvent.changeText(search, 'alpine');
    expect(shown()).toEqual(['Alpine stove', 'Alpine tent']);

    await fireEvent.press(screen.getByRole('button', { name: 'Cooking' }));
    expect(shown()).toEqual(['Alpine stove']);
    // The summary still counts all gear.
    expect(screen.getByLabelText('Shelter: 1 items')).toBeOnTheScreen();

    await fireEvent.changeText(search, 'nothing like it');
    expect(shown()).toEqual([]);
    expect(screen.getByText('No matches')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Clear search and filters' }));
    expect(shown()).toEqual(['Alpine stove', 'Alpine tent', 'Pot']);
    expect(search).toHaveDisplayValue('');
  });
});
