import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { GearItem } from '@/types';
import { formatItemWeight } from '@/utils/weight';

interface GearListItemProps {
  item: GearItem;
  onPress: (id: number) => void;
}

export const GearListItem = memo(function GearListItem({ item, onPress }: GearListItemProps) {
  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(item.id)} style={styles.card}>
      <View style={styles.info}>
        <Text numberOfLines={2} style={styles.name}>
          {item.name}
        </Text>
        {item.brand ? (
          <Text numberOfLines={1} style={styles.brand}>
            {item.brand}
          </Text>
        ) : null}
      </View>
      <Text style={styles.weight}>{formatItemWeight(item.weightGrams)}</Text>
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
    backgroundColor: colors.itemCard,
    elevation: 2,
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
  weight: {
    ...typography.body,
    color: colors.text,
  },
});
