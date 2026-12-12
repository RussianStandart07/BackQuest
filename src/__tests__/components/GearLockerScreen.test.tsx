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

describe('GearLockerScreen', () => {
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
