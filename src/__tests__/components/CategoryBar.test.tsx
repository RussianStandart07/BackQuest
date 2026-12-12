import { render, screen } from '@testing-library/react-native';

import { CategoryBar } from '@/components/packs/CategoryBar';
import { GEAR_CATEGORIES } from '@/constants/gear';
import { categoryColors } from '@/theme/colors';

describe('CategoryBar', () => {
  it('gives each segment the color of its category', async () => {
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
