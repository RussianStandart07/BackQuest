import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

interface PillHeaderProps {
  title: string;
  /** Pushed screens pass this to show a back arrow instead of the tent icon. */
  onBack?: () => void;
  /** Content of the optional right pill. Without it there is no right pill. */
  actions?: ReactNode;
}

export function PillHeader({ title, onBack, actions }: PillHeaderProps) {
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
      {actions ? <View style={styles.pill}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
  titlePill: {
    flexShrink: 1,
  },
  title: {
    ...typography.title,
    flexShrink: 1,
    color: colors.text,
  },
});
