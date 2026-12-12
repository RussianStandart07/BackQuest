import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { CategorySummaryCard } from '@/components/gear/CategorySummaryCard';
import { GearListItem } from '@/components/gear/GearListItem';
import { WeightSummaryCard } from '@/components/gear/WeightSummaryCard';
import { useGearStore, useWeightSummary } from '@/store/gearStore';
import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import type { GearItem, RootStackParamList } from '@/types';

const SUMMARY_HEIGHT = 320;
const PAGES = ['categories', 'weights'] as const;

/** The two summary cards, side by side, one page at a time. */
function SummaryPager({ items }: { items: GearItem[] }) {
  const summary = useWeightSummary();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setPage(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  return (
    <View style={styles.pager} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
      >
        <View style={[styles.page, { width }]}>
          <CategorySummaryCard items={items} />
        </View>
        <View style={[styles.page, { width }]}>
          <WeightSummaryCard summary={summary} />
        </View>
      </ScrollView>
      <View style={styles.dots}>
        {PAGES.map((key, index) => (
          <View key={key} style={[styles.dot, index === page && styles.dotActive]} />
        ))}
      </View>
    </View>
  );
}

export function GearLockerScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const items = useGearStore((state) => state.items);

  const edit = useCallback(
    (gearId: number) => navigation.navigate('GearForm', { mode: 'edit', gearId }),
    [navigation],
  );

  return (
    <Screen withTabBar>
      <PillHeader title="Gear Locker" />
      {items.length === 0 ? (
        <EmptyState
          icon="clipboard-text"
          title="No gear yet"
          message="Tap + and choose New gear item to add your first piece of gear."
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <GearListItem item={item} onPress={edit} />}
          ListHeaderComponent={<SummaryPager items={items} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  pager: {
    gap: spacing.sm,
  },
  page: {
    height: SUMMARY_HEIGHT,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.segments[4],
  },
  dotActive: {
    backgroundColor: colors.primary,
  },
});
