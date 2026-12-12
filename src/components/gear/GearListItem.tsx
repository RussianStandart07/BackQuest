import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { categoryColors, colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { GearItem } from '@/types';
import { formatPrice } from '@/utils/price';
import { formatItemWeight } from '@/utils/weight';

interface GearListItemProps {
  item: GearItem;
  onPress: (id: number) => void;
}

export const GearListItem = memo(function GearListItem({ item, onPress }: GearListItemProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(item.id)}
      style={[styles.card, { borderLeftColor: categoryColors[item.category] }]}
    >
      <View style={styles.info}>
        <Text numberOfLines={2} style={styles.name}>
          {item.name}
        </Text>
        {item.brand ? (
          <Text numberOfLines={1} style={styles.brand}>
            {item.brand}
          </Text>
        ) : null}
        <View
          testID="category-pill"
          style={[styles.pill, { backgroundColor: categoryColors[item.category] }]}
        >
          <Text style={styles.category}>{item.category}</Text>
        </View>
      </View>
      <View style={styles.figures}>
        <Text style={styles.weight}>{formatItemWeight(item.weightGrams)}</Text>
        {item.price !== null ? <Text style={styles.price}>{formatPrice(item.price)}</Text> : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 72,
    padding: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 6,
    backgroundColor: colors.itemCard,
    elevation: 2,
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  category: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  brand: {
    ...typography.body,
    color: colors.textMuted,
  },
  figures: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  price: {
    fontSize: 14,
    color: colors.textMuted,
  },
  weight: {
    ...typography.body,
    color: colors.text,
  },
});
