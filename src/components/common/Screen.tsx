import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';
import { spacing, TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from '@/theme/spacing';

interface ScreenProps {
  children: ReactNode;
  /** Set on tab screens so that content is not hidden behind the floating tab bar. */
  withTabBar?: boolean;
}

export function Screen({ children, withTabBar = false }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const tabBarSpace = withTabBar ? TAB_BAR_HEIGHT + TAB_BAR_MARGIN : 0;

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top + spacing.sm,
          paddingBottom: insets.bottom + tabBarSpace,
          paddingLeft: insets.left + spacing.lg,
          paddingRight: insets.right + spacing.lg,
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
