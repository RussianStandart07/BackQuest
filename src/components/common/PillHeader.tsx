import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';

interface PillHeaderProps {
  title: string;
  /** Pushed screens pass this to show a back arrow instead of the tent icon. */
  onBack?: () => void;
  /** Tab screens pass this to show the "Settings" pill at the far right. */
  onSettings?: () => void;
  /** Content of the optional right pill. Without it there is no right pill. */
  actions?: ReactNode;
}

export function PillHeader({ title, onBack, onSettings, actions }: PillHeaderProps) {
  const { styles, colors } = useStyles();
  return (
    <View style={styles.row}>
      <View style={[styles.pill, styles.titlePill]}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={spacing.md}
            onPress={onBack}
          >
            <MaterialCommunityIcons name="arrow-left" size={28} color={colors.text} />
          </Pressable>
        ) : (
          <MaterialCommunityIcons name="tent" size={28} color={colors.text} />
        )}
        <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
      </View>
      {actions || onSettings ? (
        <View style={styles.trailing}>
          {actions ? <View style={styles.pill}>{actions}</View> : null}
          {onSettings ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Settings"
              hitSlop={spacing.sm}
              onPress={onSettings}
              style={[styles.pill, styles.settingsPill]}
            >
              <MaterialCommunityIcons name="dots-vertical" size={28} color={colors.text} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.headerPill,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  settingsPill: {
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  titlePill: {
    flexShrink: 1,
  },
  title: {
    ...typography.title,
    flexShrink: 1,
    color: colors.text,
  },
}));
