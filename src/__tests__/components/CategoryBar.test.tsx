import { render, screen } from '@testing-library/react-native';

import { CategoryBar } from '@/components/packs/CategoryBar';
import { GEAR_CATEGORIES } from '@/constants/gear';
import { categoryColors } from '@/theme/colors';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

describe('CategoryBar', () => {
  it('gives each of the seven categories a segment in its own color', async () => {
    expect(GEAR_CATEGORIES).toHaveLength(7);
    expect(new Set(GEAR_CATEGORIES.map((category) => categoryColors[category])).size).toBe(7);
    const segments = GEAR_CATEGORIES.map((category, index) => ({ category, grams: 600 - index }));

    await render(<CategoryBar segments={segments} />);

    for (const { category, grams } of segments) {
      expect(screen.getByTestId(`segment-${category}`)).toHaveStyle({
        backgroundColor: categoryColors[category],
        flex: grams,
      });
    }
  });
});
