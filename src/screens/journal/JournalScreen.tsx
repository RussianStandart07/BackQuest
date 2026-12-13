import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { FilterChips, type FilterChip } from '@/components/common/FilterChips';
import { NoMatches } from '@/components/common/NoMatches';
import { OptionPicker } from '@/components/common/OptionPicker';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { SearchBar } from '@/components/common/SearchBar';
import { JournalCard } from '@/components/journal/JournalCard';
import { ProgressSummaryCard } from '@/components/journal/ProgressSummaryCard';
import { entryPlace, questById } from '@/data/sidequests';
import { useCustomQuestStore } from '@/store/customQuestStore';
import { useJournalStore } from '@/store/journalStore';
import { usePackStore } from '@/store/packStore';
import { radius, spacing } from '@/theme/spacing';
import { createThemedStyles } from '@/theme/useTheme';
import type { JournalEntry, RootStackParamList } from '@/types';
import { filterJournal, type JournalFilters, type JournalKind } from '@/utils/journalFilter';
import { summarizeProgress } from '@/utils/progress';

const NO_FILTERS: JournalFilters = { query: '', kind: 'All', range: null, packId: null };
const KIND_CHIPS: FilterChip<JournalKind>[] = [
  { value: 'All' },
  { value: 'With Photo' },
  { value: 'Sidequests' },
  { value: 'Standalone' },
];
/** The picker value that stands for "no filter". */
const ANY = '';

export function JournalScreen() {
  const { styles } = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const entries = useJournalStore((state) => state.entries);
  const packs = usePackStore((state) => state.packs);
  const customQuests = useCustomQuestStore((state) => state.quests);
  const [filters, setFilters] = useState(NO_FILTERS);
  const setFilter = <K extends keyof JournalFilters>(key: K, value: JournalFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const placeOf = useCallback(
    (entry: JournalEntry) => entryPlace(entry, customQuests),
    [customQuests],
  );
  // The pickers offer only what the journal contains.
  const ranges = useMemo(() => {
    const found = entries.flatMap((entry) => placeOf(entry).mountainRange ?? []);
    return [...new Set(found)].sort((a, b) => a.localeCompare(b));
  }, [entries, placeOf]);
  const usedPacks = useMemo(() => {
    const ids = new Set(entries.map((entry) => entry.packId));
    return packs.filter((pack) => ids.has(pack.id));
  }, [entries, packs]);

  // A selection whose last entry or pack is gone no longer applies.
  const range = filters.range !== null && ranges.includes(filters.range) ? filters.range : null;
  const packId = usedPacks.some((pack) => pack.id === filters.packId) ? filters.packId : null;
  const { query, kind } = filters;
  const shown = useMemo(
    () => filterJournal(entries, { query, kind, range, packId }, placeOf),
    [entries, query, kind, range, packId, placeOf],
  );

  // Over all entries, whatever the search and filters show.
  const progress = useMemo(
    () => summarizeProgress(entries, (id) => questById(id, customQuests)),
    [entries, customQuests],
  );

  const open = useCallback(
    (entryId: number) => navigation.navigate('JournalDetail', { entryId }),
    [navigation],
  );
  const edit = useCallback(
    (entryId: number) => navigation.navigate('JournalForm', { mode: 'edit', entryId }),
    [navigation],
  );

  return (
    <Screen withTabBar>
      <PillHeader
        title="Journal"
        onSettings={() => navigation.navigate('Settings')}
      />
      {entries.length === 0 ? (
        <EmptyState
          icon="book-open-variant"
          title="No entries yet"
          message="Complete a sidequest with a photo, or write an entry of your own."
          action={{
            label: 'New journal entry',
            onPress: () => navigation.navigate('JournalForm', { mode: 'create' }),
          }}
        />
      ) : (
        <>
          <View style={styles.filters}>
            <SearchBar
              value={query}
              onChangeText={(text) => setFilter('query', text)}
              placeholder="Search journal"
            />
            <FilterChips
              chips={KIND_CHIPS}
              value={kind}
              onChange={(value) => setFilter('kind', value)}
            />
            {ranges.length > 0 || usedPacks.length > 0 ? (
              <View style={styles.pickers}>
                {ranges.length > 0 ? (
                  <View style={styles.picker}>
                    <OptionPicker
                      label="Range"
                      value={range ?? ANY}
                      options={[ANY, ...ranges]}
                      format={(value) => value || 'All ranges'}
                      onChange={(value) => setFilter('range', value || null)}
                    />
                  </View>
                ) : null}
                {usedPacks.length > 0 ? (
                  <View style={styles.picker}>
                    <OptionPicker
                      label="Pack"
                      value={packId === null ? ANY : String(packId)}
                      options={[ANY, ...usedPacks.map((pack) => String(pack.id))]}
                      format={(value) =>
                        usedPacks.find((pack) => String(pack.id) === value)?.name ?? 'All packs'
                      }
                      onChange={(value) => setFilter('packId', value ? Number(value) : null)}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
          <FlatList
            data={shown}
            keyExtractor={(entry) => String(entry.id)}
            renderItem={({ item }) => <JournalCard entry={item} onPress={open} onEdit={edit} />}
            ListHeaderComponent={progress ? <ProgressSummaryCard progress={progress} /> : undefined}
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
  pickers: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  picker: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.md,
    backgroundColor: colors.field,
  },
  list: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
}));
