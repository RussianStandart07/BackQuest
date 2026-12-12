import { Pressable, Text } from 'react-native';

import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** "plain" is a text-only button for secondary choices. */
  variant?: 'primary' | 'plain';
  disabled?: boolean;
}

export function Button({ label, onPress, variant = 'primary', disabled = false }: ButtonProps) {
  const { styles } = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, variant === 'primary' && styles.primary, disabled && styles.disabled]}
    >
      <Text style={[styles.label, variant === 'primary' ? styles.primaryLabel : styles.plainLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = createThemedStyles((colors) => ({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  primary: {
    backgroundColor: colors.primary,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    ...typography.button,
  },
  primaryLabel: {
    color: colors.background,
  },
  plainLabel: {
    color: colors.accent,
  },
}));
