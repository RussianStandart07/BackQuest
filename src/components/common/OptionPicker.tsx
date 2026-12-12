import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';

interface OptionPickerProps<T extends string> {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  /** The text shown for an option, when it is not the value itself. */
  format?: (value: T) => string;
}

/** A form row that opens a list of options to choose one from. */
export function OptionPicker<T extends string>({
  label,
  value,
  options,
  onChange,
  format = (option) => option,
}: OptionPickerProps<T>) {
  const { styles, colors } = useStyles();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${format(value)}`}
        onPress={() => setOpen(true)}
        style={styles.field}
      >
        <Text style={styles.label}>{label}</Text>
        <View style={styles.valueRow}>
          <Text numberOfLines={1} style={[styles.value, styles.current]}>
            {format(value)}
          </Text>
          <MaterialCommunityIcons name="chevron-down" size={22} color={colors.textMuted} />
        </View>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.center}>
          <Pressable
            accessibilityLabel="Close"
            style={styles.backdrop}
            onPress={() => setOpen(false)}
          />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <ScrollView>
              {options.map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: option === value }}
                  onPress={() => {
                    onChange(option);
                    setOpen(false);
                  }}
                  style={styles.option}
                >
                  <Text style={[styles.value, styles.current]}>{format(option)}</Text>
                  {option === value ? (
                    <MaterialCommunityIcons name="check" size={22} color={colors.primary} />
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const useStyles = createThemedStyles((colors) => ({
  field: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 32,
  },
  value: {
    ...typography.body,
    color: colors.text,
  },
  current: {
    flexShrink: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(21, 39, 43, 0.3)',
  },
  sheet: {
    // Long lists scroll inside the sheet.
    maxHeight: '100%',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    elevation: 6,
  },
  sheetTitle: {
    ...typography.button,
    color: colors.textMuted,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
}));
