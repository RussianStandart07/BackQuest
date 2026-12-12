import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { Pack, PackSummary } from '@/types';
import { formatPackKg } from '@/utils/packSummary';

import { CategoryBar } from './CategoryBar';

interface PackCardProps {
  pack: Pack;
  summary: PackSummary;
  onPress: (packId: number) => void;
}

export const PackCard = memo(function PackCard({ pack, summary, onPress }: PackCardProps) {
  const { totalCount, plannedGrams, baseGrams, segments } = summary;
  const count = `${totalCount} ${totalCount === 1 ? 'item' : 'items'}`;

  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(pack.id)} style={styles.card}>
      <View style={styles.header}>
        <Text numberOfLines={2} style={styles.name}>
          {pack.name}
        </Text>
        <Text style={styles.total}>
          {formatPackKg(plannedGrams)}
          <Text style={styles.unit}> kg</Text>
        </Text>
      </View>
      {pack.description ? (
        <Text numberOfLines={2} style={styles.description}>
          {pack.description}
        </Text>
      ) : null}
      <Text style={styles.meta}>
        {totalCount === 0 ? count : `${count} · base ${formatPackKg(baseGrams)}`}
      </Text>
      <CategoryBar segments={segments} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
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
});
