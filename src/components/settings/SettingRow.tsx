import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, Text, View } from 'react-native';

import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';

interface SettingRowProps {
  label: string;
  value: string;
  onPress: () => void;
}

/** A setting with its current value, which opens a modal to change it. */
export function SettingRow({ label, value, onPress }: SettingRowProps) {
  const { styles, colors } = useStyles();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      style={styles.row}
    >
      <Text style={styles.label}>{label}</Text>
      <View style={styles.valueRow}>
        <Text numberOfLines={2} style={styles.value}>
          {value}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={22} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

const useStyles = createThemedStyles((colors) => ({
  row: {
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
    flexShrink: 1,
    color: colors.text,
  },
}));
