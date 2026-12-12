import { Pressable, ScrollView, Text, View } from 'react-native';

import { radius, spacing } from '@/theme/spacing';
import { createThemedStyles } from '@/theme/useTheme';

export interface FilterChip<T extends string> {
  value: T;
  /** Defaults to the value. */
  label?: string;
  /** Shows a color dot next to the label. */
  color?: string;
}

interface FilterChipsProps<T extends string> {
  chips: readonly FilterChip<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** A horizontally scrolling row of chips, exactly one of them selected. */
export function FilterChips<T extends string>({ chips, value, onChange }: FilterChipsProps<T>) {
  const { styles } = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      // A ScrollView would otherwise stretch to fill the column.
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {chips.map((chip) => {
        const selected = chip.value === value;
        return (
          <Pressable
            key={chip.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(chip.value)}
            style={[styles.chip, selected && styles.selected]}
          >
            {chip.color ? (
              <View
                testID={`chip-dot-${chip.value}`}
                style={[styles.dot, { backgroundColor: chip.color }]}
              />
            ) : null}
            <Text style={styles.label}>{chip.label ?? chip.value}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = createThemedStyles((colors) => ({
  scroll: {
    flexGrow: 0,
  },
  row: {
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.full,
    backgroundColor: colors.background,
  },
  selected: {
    borderColor: colors.primary,
    backgroundColor: colors.tabActive,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radius.full,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
}));
