import { View } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';
import { categoryColors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { createThemedStyles } from '@/theme/useTheme';
import type { CategorySegment } from '@/types';
import { formatGramsAndKg } from '@/utils/weight';

/** Horizontal bar split by the weight of each category; nothing for a pack without weight. */
export function CategoryBar({ segments }: { segments: CategorySegment[] }) {
  const { styles } = useStyles();
  const format = useSettingsStore((state) => state.settings.weightFormat);
  if (segments.length === 0) return null;

  const description = segments
    .map(({ category, grams }) => `${category} ${formatGramsAndKg(grams, format)}`)
    .join(', ');

  return (
    <View accessible accessibilityLabel={`Weight by category: ${description}`} style={styles.bar}>
      {segments.map(({ category, grams }) => (
        <View
          key={category}
          testID={`segment-${category}`}
          style={[styles.segment, { flex: grams, backgroundColor: categoryColors[category] }]}
        />
      ))}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  bar: {
    flexDirection: 'row',
    gap: spacing.xs,
    height: 8,
    overflow: 'hidden',
    borderRadius: radius.full,
  },
  segment: {
    // Keeps a very light category visible.
    minWidth: 4,
  },
}));
