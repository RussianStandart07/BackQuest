import { render, screen } from '@testing-library/react-native';

import { GearListItem } from '@/components/gear/GearListItem';
import { GEAR_CATEGORIES } from '@/constants/gear';
import { categoryColors } from '@/theme/colors';
import type { GearItem } from '@/types';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const item: GearItem = {
  id: 1,
  name: 'Tent',
  brand: null,
  category: 'Shelter',
  weightGrams: 1200,
  weightClass: 'Base Weight',
  notes: null,
  photoPath: null,
  price: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('GearListItem', () => {
  it('shows its category name on its category color', async () => {
    await render(<GearListItem item={item} onPress={jest.fn()} />);

    expect(screen.getByText('Shelter')).toBeOnTheScreen();
    expect(screen.getByTestId('category-pill')).toHaveStyle({
      backgroundColor: categoryColors.Shelter,
    });
    expect(screen.getByRole('button')).toHaveStyle({ borderLeftColor: categoryColors.Shelter });
  });

  it.each([
    [1249.9, '€1,249.90'],
    [0, '€0.00'],
  ])('shows the price %p', async (price, text) => {
    await render(<GearListItem item={{ ...item, price }} onPress={jest.fn()} />);

    expect(screen.getByText(text)).toBeOnTheScreen();
  });

  it('shows no price when none is set', async () => {
    await render(<GearListItem item={item} onPress={jest.fn()} />);

    expect(screen.queryByText(/€/)).toBeNull();
  });

  it.each([...GEAR_CATEGORIES])('uses the color of the %s category', async (category) => {
    await render(<GearListItem item={{ ...item, category }} onPress={jest.fn()} />);

    expect(screen.getByText(category)).toBeOnTheScreen();
    expect(screen.getByTestId('category-pill')).toHaveStyle({
      backgroundColor: categoryColors[category],
    });
  });
});
