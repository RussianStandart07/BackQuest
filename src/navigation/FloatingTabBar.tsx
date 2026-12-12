import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useState, type ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';

import { radius, spacing, TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { TabParamList } from '@/types';

import { QuickAddMenu } from './QuickAddMenu';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const TABS: Record<keyof TabParamList, { label: string; icon: IconName }> = {
  MyPacks: { label: 'My Packs', icon: 'bag-personal' },
  GearLocker: { label: 'Gear Locker', icon: 'clipboard-text' },
  Sidequests: { label: 'Sidequests', icon: 'compass' },
  Journal: { label: 'Journal', icon: 'book-open-variant' },
};

/** The quick add button sits after this many tabs. */
const TABS_BEFORE_ADD = 2;

export function FloatingTabBar({ state, navigation, insets }: BottomTabBarProps) {
  const { styles, colors } = useStyles();
  const [menuOpen, setMenuOpen] = useState(false);
  const bottom = insets.bottom + TAB_BAR_MARGIN;

  const items = state.routes.map((route, index) => {
    const focused = state.index === index;
    const { label, icon } = TABS[route.name as keyof TabParamList];

    const onPress = () => {
      const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) {
        navigation.navigate(route.name, route.params);
      }
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        onPress={onPress}
        onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
        style={[styles.tab, focused && styles.tabActive]}
      >
        <MaterialCommunityIcons name={icon} size={26} color={colors.text} />
        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.label}>
          {label}
        </Text>
      </Pressable>
    );
  });

  items.splice(
    TABS_BEFORE_ADD,
    0,
    <View key="quick-add" style={styles.addSlot}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quick add"
        onPress={() => setMenuOpen(true)}
        style={styles.addButton}
      >
        <MaterialCommunityIcons name="plus" size={32} color={colors.addIcon} />
      </Pressable>
    </View>,
  );

  return (
    <>
      <View style={[styles.bar, { bottom }]}>{items}</View>
      <QuickAddMenu
        visible={menuOpen}
        bottomOffset={bottom + TAB_BAR_HEIGHT + spacing.sm}
        onClose={() => setMenuOpen(false)}
      />
    </>
  );
}

const useStyles = createThemedStyles((colors) => ({
  bar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.tabBar,
    elevation: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
  },
  tabActive: {
    backgroundColor: colors.tabActive,
  },
  label: {
    ...typography.label,
    color: colors.text,
  },
  addSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.addButton,
  },
}));
