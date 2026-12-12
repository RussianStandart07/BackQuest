import { StyleSheet, Text, View } from 'react-native';

import { GEAR_CATEGORIES, WEIGHT_CLASSES } from '@/constants/gear';
import { categoryColors, colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { WeightSummary } from '@/types';
import { formatGramsAndKg } from '@/utils/weight';

/** Weight per category, split by classification. Categories without weight are left out. */
export function CategoryBreakdownList({ byCategory }: { byCategory: WeightSummary['byCategory'] }) {
  return (
    <View style={styles.list}>
      {GEAR_CATEGORIES.map((category) => {
        const weights = byCategory[category];
        const total = WEIGHT_CLASSES.reduce((sum, weightClass) => sum + weights[weightClass], 0);
        if (total === 0) return null;

        return (
          <View key={category} style={styles.category}>
            <View style={styles.row}>
              <View style={styles.label}>
                <View style={[styles.dot, { backgroundColor: categoryColors[category] }]} />
                <Text style={styles.name}>{category}</Text>
              </View>
              <Text style={styles.name}>{formatGramsAndKg(total)}</Text>
            </View>
            {WEIGHT_CLASSES.filter((weightClass) => weights[weightClass] > 0).map((weightClass) => (
              <View key={weightClass} style={styles.row}>
                <Text style={styles.detail}>{weightClass}</Text>
                <Text style={styles.detail}>{formatGramsAndKg(weights[weightClass])}</Text>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  category: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radius.full,
  },
  name: {
    ...typography.button,
    color: colors.text,
  },
  detail: {
    fontSize: 14,
    color: colors.textMuted,
  },
});
