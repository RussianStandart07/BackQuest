import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { FlatList, Switch, Text, View } from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { FilterChips, type FilterChip } from '@/components/common/FilterChips';
import { NoMatches } from '@/components/common/NoMatches';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { SearchBar } from '@/components/common/SearchBar';
import { SectionHeader } from '@/components/common/SectionHeader';
import { GEAR_CATEGORIES } from '@/constants/gear';
import { useGearStore } from '@/store/gearStore';
import { usePackStore } from '@/store/packStore';
import { useSettingsStore } from '@/store/settingsStore';
import { categoryColors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { RootStackParamList } from '@/types';
import { toListRows } from '@/utils/grouping';
import { filterGear, type GearFilters } from '@/utils/search';
import { formatItemWeight } from '@/utils/weight';

/** The chip for the default categories of the settings. */
const MINE = 'My categories';

interface Filters {
  query: string;
  category: GearFilters['category'] | typeof MINE;
}

const NO_FILTERS: Filters = { query: '', category: 'All' };
const CATEGORY_CHIPS: FilterChip<Filters['category']>[] = [
  { value: 'All' },
  ...GEAR_CATEGORIES.map((category) => ({ value: category, color: categoryColors[category] })),
];

export function SelectGearScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'SelectGear'>) {
  const { styles, colors } = useStyles();
  const { packId } = route.params;
  const items = useGearStore((state) => state.items);
  const rows = usePackStore((state) => state.rows);
  const [message, setMessage] = useState<string | null>(null);
  const format = useSettingsStore((state) => state.settings.weightFormat);
  const grouped = useSettingsStore((state) => state.settings.groupByCategory);
  const defaults = useSettingsStore((state) => state.settings.defaultCategories);
  const narrowed = defaults.length < GEAR_CATEGORIES.length;
  const [filters, setFilters] = useState<Filters>(() =>
    narrowed ? { ...NO_FILTERS, category: MINE } : NO_FILTERS,
  );
  const chips = narrowed ? [{ value: MINE } as const, ...CATEGORY_CHIPS] : CATEGORY_CHIPS;
  // Only what is listed changes; the pack keeps the items that are filtered out.
  const shown = useMemo(() => {
    const { query, category } = filters;
    const mine = category === MINE;
    const found = filterGear(items, {
      query,
      category: mine ? 'All' : category,
      weightClass: 'All',
    });
    return toListRows(
      mine ? found.filter((item) => defaults.includes(item.category)) : found,
      grouped,
      (item) => item.category,
    );
  }, [items, filters, defaults, grouped]);
  const selected = new Set(
    rows.filter((row) => row.packId === packId).map((row) => row.gearItemId),
  );

  const setInPack = async (gearId: number, inPack: boolean) => {
    const saved = await usePackStore.getState().setItemInPack(packId, gearId, inPack);
    setMessage(saved ? null : usePackStore.getState().lastError);
  };

  return (
    <Screen>
      <PillHeader title="Select gear" onBack={() => navigation.goBack()} />
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.message}>
          {message}
        </Text>
      ) : null}
      {items.length === 0 ? (
        <EmptyState
          icon="clipboard-text"
          title="No gear yet"
          message="Add gear to your Gear Locker first, then select it here."
        />
      ) : (
        <>
          <View style={styles.filters}>
            <SearchBar
              value={filters.query}
              onChangeText={(query) => setFilters((current) => ({ ...current, query }))}
              placeholder="Search gear"
            />
            <FilterChips
              chips={chips}
              value={filters.category}
              onChange={(category) => setFilters((current) => ({ ...current, category }))}
            />
          </View>
          <FlatList
            data={shown}
            extraData={rows}
            keyExtractor={(row) =>
              row.type === 'header' ? `header-${row.category}` : String(row.item.id)
            }
            renderItem={({ item: row }) => {
              if (row.type === 'header') return <SectionHeader title={row.category} />;
              const { item } = row;
              return (
                <View style={styles.card}>
                  <View style={styles.info}>
                    <Text numberOfLines={2} style={styles.name}>
                      {item.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.detail}>
                      {`${item.category} · ${formatItemWeight(item.weightGrams, format)}`}
                    </Text>
                  </View>
                  <Switch
                    accessibilityLabel={item.name}
                    value={selected.has(item.id)}
                    onValueChange={(value) => setInPack(item.id, value)}
                    trackColor={{ false: colors.segments[4], true: colors.tabActive }}
                    thumbColor={selected.has(item.id) ? colors.primary : colors.switchThumb}
                  />
                </View>
              );
            }}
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
    paddingBottom: spacing.lg,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.itemCard,
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    ...typography.button,
    color: colors.text,
  },
  detail: {
    fontSize: 14,
    color: colors.textMuted,
  },
  message: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
    paddingTop: spacing.md,
  },
}));
