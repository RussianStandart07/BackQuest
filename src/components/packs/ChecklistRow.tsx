import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { PackLoadoutRow } from '@/types';
import { formatPrice } from '@/utils/price';
import { formatItemWeight } from '@/utils/weight';

interface ChecklistRowProps {
  row: PackLoadoutRow;
  onToggle: (gearId: number) => void;
  /** Set in the edit packing mode: a remove button takes the place of the checkbox. */
  onRemove?: (gearId: number) => void;
}

export const ChecklistRow = memo(function ChecklistRow({
  row,
  onToggle,
  onRemove,
}: ChecklistRowProps) {
  const { styles, colors } = useStyles();
  const format = useSettingsStore((state) => state.settings.weightFormat);
  const currency = useSettingsStore((state) => state.settings.currency);
  const { gear, isPacked } = row;
  // Without a checkbox, a packed item is not marked either.
  const crossedOut = isPacked && !onRemove;

  const details = (
    <>
      <View style={styles.info}>
        <Text numberOfLines={2} style={[styles.name, crossedOut && styles.packed]}>
          {gear.name}
        </Text>
        <Text numberOfLines={1} style={styles.detail}>
          {gear.brand ? `${gear.brand} · ${gear.category}` : gear.category}
        </Text>
      </View>
      <View style={styles.figures}>
        <Text style={styles.weight}>{formatItemWeight(gear.weightGrams, format)}</Text>
        {gear.price !== null ? (
          <Text style={styles.detail}>{formatPrice(gear.price, currency)}</Text>
        ) : null}
      </View>
    </>
  );

  if (onRemove) {
    return (
      <View style={styles.card}>
        {details}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${gear.name} from pack`}
          hitSlop={spacing.sm}
          onPress={() => onRemove(gear.id)}
        >
          <MaterialCommunityIcons name="close-circle-outline" size={28} color={colors.error} />
        </Pressable>
      </View>
    );
  }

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
      {details}
    </Pressable>
  );
});

const useStyles = createThemedStyles((colors) => ({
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
}));
