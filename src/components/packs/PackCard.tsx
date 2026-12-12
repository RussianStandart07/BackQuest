import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { Pack, PackSummary } from '@/types';
import { formatPackWeight } from '@/utils/packSummary';

import { CategoryBar } from './CategoryBar';

interface PackCardProps {
  pack: Pack;
  summary: PackSummary;
  onPress: (packId: number) => void;
}

export const PackCard = memo(function PackCard({ pack, summary, onPress }: PackCardProps) {
  const { styles } = useStyles();
  const format = useSettingsStore((state) => state.settings.weightFormat);
  const { totalCount, plannedGrams, baseGrams, segments } = summary;
  const count = `${totalCount} ${totalCount === 1 ? 'item' : 'items'}`;

  const total = formatPackWeight(plannedGrams, format);
  const base = formatPackWeight(baseGrams, format);
  // The metric card names the unit once, next to the total.
  const baseText = format === 'metric' ? base.value : `${base.value} ${base.unit}`.trim();

  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(pack.id)} style={styles.card}>
      <View style={styles.header}>
        <Text numberOfLines={2} style={styles.name}>
          {pack.name}
        </Text>
        <Text style={styles.total}>
          {total.value}
          {total.unit ? <Text style={styles.unit}> {total.unit}</Text> : null}
        </Text>
      </View>
      {pack.description ? (
        <Text numberOfLines={2} style={styles.description}>
          {pack.description}
        </Text>
      ) : null}
      <Text style={styles.meta}>
        {totalCount === 0 ? count : `${count} · base ${baseText}`}
      </Text>
      <CategoryBar segments={segments} />
    </Pressable>
  );
});

const useStyles = createThemedStyles((colors) => ({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  name: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  total: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.accent,
  },
  unit: {
    fontSize: 14,
    fontWeight: '400',
    color: colors.textMuted,
  },
  description: {
    ...typography.body,
    color: colors.text,
  },
  meta: {
    fontSize: 14,
    color: colors.textMuted,
  },
}));
