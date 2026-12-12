import { render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { PackDetailScreen } from '@/screens/packs/PackDetailScreen';
import { useGearStore } from '@/store/gearStore';
import { usePackStore } from '@/store/packStore';
import type { GearItem, PackItem } from '@/types';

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
    packs: [{ id: 7, name: 'Weekend', description: null, createdAt: '', updatedAt: '' }],
    rows: [row(1, true), row(2)],
  });
});

const renderScreen = () => {
  const props = { navigation: { goBack: jest.fn() }, route: { params: { packId: 7 } } };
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
