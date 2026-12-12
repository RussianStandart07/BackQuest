import { ScrollView, Text, View } from 'react-native';

import { GEAR_CATEGORIES } from '@/constants/gear';
import { categoryColors, categoryTrack, onCategory } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { GearItem } from '@/types';
import { countByCategory } from '@/utils/weight';

/** Item count per category as horizontal bars; the largest count fills the whole width. */
export function CategorySummaryCard({ items }: { items: GearItem[] }) {
  const { styles } = useStyles();
  const counts = countByCategory(items);
  const max = Math.max(1, ...Object.values(counts));
  const categories = [...GEAR_CATEGORIES].sort((a, b) => counts[b] - counts[a]);

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Gear Category Summary
      </Text>
      <ScrollView nestedScrollEnabled contentContainerStyle={styles.bars}>
        {categories.map((category) => (
          <View
            key={category}
            accessible
            accessibilityLabel={`${category}: ${counts[category]} items`}
            style={styles.track}
          >
            <View
              style={[
                styles.fill,
                {
                  width: `${(counts[category] / max) * 100}%`,
                  backgroundColor: categoryColors[category],
                },
              ]}
            />
            <Text style={styles.name}>{category}</Text>
            <Text style={styles.count}>{counts[category]}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  card: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.panel,
  },
  title: {
    ...typography.button,
    color: colors.text,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.segments[4],
  },
  bars: {
    gap: spacing.sm,
    padding: spacing.md,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    overflow: 'hidden',
    // White, so that the grey of "Other" stands out from the empty part.
    backgroundColor: categoryTrack,
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.md,
  },
  name: {
    ...typography.body,
    color: onCategory,
  },
  count: {
    ...typography.button,
    color: onCategory,
  },
}));
