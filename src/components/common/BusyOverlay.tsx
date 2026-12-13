import { ActivityIndicator, Modal, Text, View } from 'react-native';

import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';

/** Covers the whole app, and ignores the back button, while `message` is set. */
export function BusyOverlay({ message }: { message: string | null }) {
  const { styles, colors } = useStyles();

  return (
    <Modal
      visible={message !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {}}
    >
      <View style={styles.backdrop}>
        <View accessibilityLiveRegion="polite" style={styles.box}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.message}>{message}</Text>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = createThemedStyles((colors) => ({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(21, 39, 43, 0.5)',
  },
  box: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    elevation: 6,
  },
  message: {
    ...typography.body,
    color: colors.text,
    textAlign: 'center',
  },
}));
