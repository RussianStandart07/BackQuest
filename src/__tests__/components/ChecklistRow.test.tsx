import { render, screen } from '@testing-library/react-native';

import { ChecklistRow } from '@/components/packs/ChecklistRow';
import type { PackLoadoutRow } from '@/types';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');

const row = (price: number | null): PackLoadoutRow => ({
  id: 1,
  packId: 1,
  gearItemId: 1,
  isPacked: false,
  addedAt: '2026-01-01T00:00:00.000Z',
  gear: {
    id: 1,
    name: 'Tent',
    brand: null,
    category: 'Shelter',
    weightGrams: 1200,
    weightClass: 'Base Weight',
    notes: null,
    photoPath: null,
    price,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
});

describe('ChecklistRow', () => {
  it.each([
    [1249.9, '€1,249.90'],
    [0, '€0.00'],
  ])('shows the price %p', async (price, text) => {
    await render(<ChecklistRow row={row(price)} onToggle={jest.fn()} />);

    expect(screen.getByText(text)).toBeOnTheScreen();
  });

  it('shows no price when none is set', async () => {
    await render(<ChecklistRow row={row(null)} onToggle={jest.fn()} />);

    expect(screen.queryByText(/€/)).toBeNull();
  });
});
