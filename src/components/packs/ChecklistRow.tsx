import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { PackLoadoutRow } from '@/types';
import { formatPrice } from '@/utils/price';
import { formatItemWeight } from '@/utils/weight';

interface ChecklistRowProps {
  row: PackLoadoutRow;
  onToggle: (gearId: number) => void;
}

export const ChecklistRow = memo(function ChecklistRow({ row, onToggle }: ChecklistRowProps) {
  const { gear, isPacked } = row;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isPacked }}
      onPress={() => onToggle(gear.id)}
      style={styles.card}
    >
      <MaterialCommunityIcons
        name={isPacked ? 'checkbox-marked' : 'checkbox-blank-outline'}
        size={28}
        color={isPacked ? colors.primary : colors.textMuted}
      />
      <View style={styles.info}>
        <Text numberOfLines={2} style={[styles.name, isPacked && styles.packed]}>
          {gear.name}
        </Text>
        <Text numberOfLines={1} style={styles.detail}>
          {gear.brand ? `${gear.brand} · ${gear.category}` : gear.category}
        </Text>
      </View>
      <View style={styles.figures}>
        <Text style={styles.weight}>{formatItemWeight(gear.weightGrams)}</Text>
        {gear.price !== null ? <Text style={styles.detail}>{formatPrice(gear.price)}</Text> : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.itemCard,
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    ...typography.button,
    color: colors.text,
  },
  packed: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  detail: {
    fontSize: 14,
    color: colors.textMuted,
  },
  figures: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  weight: {
    ...typography.body,
    color: colors.text,
  },
});
