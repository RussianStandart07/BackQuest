import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { FilterChips, type FilterChip } from '@/components/common/FilterChips';
import { NoMatches } from '@/components/common/NoMatches';
import { PinnedSummary } from '@/components/common/PinnedSummary';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { SearchBar } from '@/components/common/SearchBar';
import { SectionHeader } from '@/components/common/SectionHeader';
import { CategorySummaryCard } from '@/components/gear/CategorySummaryCard';
import { GearListItem } from '@/components/gear/GearListItem';
import { WeightSummaryCard } from '@/components/gear/WeightSummaryCard';
import { GEAR_CATEGORIES, WEIGHT_CLASSES } from '@/constants/gear';
import { useGearStore, useWeightSummary } from '@/store/gearStore';
import { useSettingsStore } from '@/store/settingsStore';
import { categoryColors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { GearItem, RootStackParamList } from '@/types';
import { toListRows } from '@/utils/grouping';
import { categorySegments } from '@/utils/packSummary';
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

/** "Gear value …" over the given items; null when none of them has a price. */
function useGearValueLine(items: GearItem[]): string | null {
  const currency = useSettingsStore((state) => state.settings.currency);
  return formatValueLine('Gear value', sumPrices(items), items.length, currency);
}

/** The pinned summary of all gear, in place of the pager. */
function PinnedGearSummary({ items }: { items: GearItem[] }) {
  const { total } = useWeightSummary();
  const valueLine = useGearValueLine(items);
  return (
    <PinnedSummary totalGrams={total} valueLine={valueLine} segments={categorySegments(items)} />
  );
}

/** The value line and, below it, the two summary cards side by side, one page at a time. */
function SummaryPager({ items }: { items: GearItem[] }) {
  const { styles } = useStyles();
  const summary = useWeightSummary();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const valueLine = useGearValueLine(items);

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
  const { styles } = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const items = useGearStore((state) => state.items);
  const [filters, setFilters] = useState(NO_FILTERS);
  const grouped = useSettingsStore((state) => state.settings.groupByCategory);
  const pinned = useSettingsStore((state) => state.settings.pinSummary);
  const shown = useMemo(
    () => toListRows(filterGear(items, filters), grouped, (item) => item.category),
    [items, filters, grouped],
  );
  const setFilter = <K extends keyof GearFilters>(key: K, value: GearFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const edit = useCallback(
    (gearId: number) => navigation.navigate('GearForm', { mode: 'edit', gearId }),
    [navigation],
  );

  return (
    <Screen withTabBar>
      <PillHeader
        title="Gear Locker"
        onSettings={() => navigation.navigate('Settings')}
      />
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
          {/* Both summaries count all gear, whatever the filters say. */}
          {pinned ? <PinnedGearSummary items={items} /> : null}
          <FlatList
            data={shown}
            keyExtractor={(row) =>
              row.type === 'header' ? `header-${row.category}` : String(row.item.id)
            }
            renderItem={({ item: row }) =>
              row.type === 'header' ? (
                <SectionHeader title={row.category} />
              ) : (
                <GearListItem item={row.item} onPress={edit} />
              )
            }
            ListHeaderComponent={pinned ? undefined : <SummaryPager items={items} />}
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

const useStyles = createThemedStyles((colors) => ({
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
}));
