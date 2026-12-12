import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { FilterChips, type FilterChip } from '@/components/common/FilterChips';
import { NoMatches } from '@/components/common/NoMatches';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { SearchBar } from '@/components/common/SearchBar';
import { CategorySummaryCard } from '@/components/gear/CategorySummaryCard';
import { GearListItem } from '@/components/gear/GearListItem';
import { WeightSummaryCard } from '@/components/gear/WeightSummaryCard';
import { GEAR_CATEGORIES, WEIGHT_CLASSES } from '@/constants/gear';
import { useGearStore, useWeightSummary } from '@/store/gearStore';
import { categoryColors, colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { GearItem, RootStackParamList } from '@/types';
import { formatValueLine, sumPrices } from '@/utils/price';
import { filterGear, type GearFilters } from '@/utils/search';

const SUMMARY_HEIGHT = 390; // fits all seven category bars without scrolling
const PAGES = ['categories', 'weights'] as const;

const NO_FILTERS: GearFilters = { query: '', category: 'All', weightClass: 'All' };
const CATEGORY_CHIPS: FilterChip<GearFilters['category']>[] = [
  { value: 'All' },
  ...GEAR_CATEGORIES.map((category) => ({ value: category, color: categoryColors[category] })),
];
const WEIGHT_CLASS_CHIPS: FilterChip<GearFilters['weightClass']>[] = [
  { value: 'All' },
  ...WEIGHT_CLASSES.map((weightClass) => ({
    value: weightClass,
    label: weightClass === 'Base Weight' ? 'Base' : weightClass,
  })),
];

/** The value line and, below it, the two summary cards side by side, one page at a time. */
function SummaryPager({ items }: { items: GearItem[] }) {
  const summary = useWeightSummary();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const valueLine = formatValueLine('Gear value', sumPrices(items), items.length);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setPage(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  return (
    <View style={styles.pager} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {valueLine ? <Text style={styles.value}>{valueLine}</Text> : null}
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
  const [filters, setFilters] = useState(NO_FILTERS);
  const shown = useMemo(() => filterGear(items, filters), [items, filters]);
  const setFilter = <K extends keyof GearFilters>(key: K, value: GearFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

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
        <>
          <View style={styles.filters}>
            <SearchBar
              value={filters.query}
              onChangeText={(query) => setFilter('query', query)}
              placeholder="Search gear"
            />
            <FilterChips
              chips={CATEGORY_CHIPS}
              value={filters.category}
              onChange={(category) => setFilter('category', category)}
            />
            <FilterChips
              chips={WEIGHT_CLASS_CHIPS}
              value={filters.weightClass}
              onChange={(weightClass) => setFilter('weightClass', weightClass)}
            />
          </View>
          <FlatList
            data={shown}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => <GearListItem item={item} onPress={edit} />}
            // The summary counts all gear, whatever the filters say.
            ListHeaderComponent={<SummaryPager items={items} />}
            ListEmptyComponent={<NoMatches onClear={() => setFilters(NO_FILTERS)} />}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: {
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  list: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  pager: {
    gap: spacing.sm,
  },
  value: {
    ...typography.body,
    color: colors.text,
    textAlign: 'center',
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
