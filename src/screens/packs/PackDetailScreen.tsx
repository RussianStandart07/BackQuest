import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { FilterChips, type FilterChip } from '@/components/common/FilterChips';
import { NoMatches } from '@/components/common/NoMatches';
import { PillHeader } from '@/components/common/PillHeader';
import { PinnedSummary } from '@/components/common/PinnedSummary';
import { Screen } from '@/components/common/Screen';
import { SearchBar } from '@/components/common/SearchBar';
import { SectionHeader } from '@/components/common/SectionHeader';
import { CategoryBar } from '@/components/packs/CategoryBar';
import { ChecklistRow } from '@/components/packs/ChecklistRow';
import { PackNotes } from '@/components/packs/PackNotes';
import { PackProgressBar } from '@/components/packs/PackProgressBar';
import { GEAR_CATEGORIES } from '@/constants/gear';
import { usePackLoadout } from '@/store/packSelectors';
import { usePackStore } from '@/store/packStore';
import { useSettingsStore } from '@/store/settingsStore';
import { categoryColors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { RootStackParamList } from '@/types';
import { toListRows } from '@/utils/grouping';
import { formatValueLine } from '@/utils/price';
import { filterLoadout, type LoadoutFilters } from '@/utils/search';
import { formatGramsAndKg } from '@/utils/weight';

const NO_FILTERS: LoadoutFilters = { query: '', category: 'All', status: 'All' };
const CATEGORY_CHIPS: FilterChip<LoadoutFilters['category']>[] = [
  { value: 'All' },
  ...GEAR_CATEGORIES.map((category) => ({ value: category, color: categoryColors[category] })),
];
const STATUS_CHIPS: FilterChip<LoadoutFilters['status']>[] = [
  { value: 'All' },
  { value: 'Unpacked' },
  { value: 'Packed' },
];

export function PackDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'PackDetail'>) {
  const { styles, colors } = useStyles();
  const { packId } = route.params;
  const pack = usePackStore((state) => state.packs.find((item) => item.id === packId));
  const summary = usePackLoadout(packId);
  const { weightFormat, currency, groupByCategory, pinSummary, packingMode } = useSettingsStore(
    (state) => state.settings,
  );
  const insets = useSafeAreaInsets();
  const [filters, setFilters] = useState(NO_FILTERS);
  const setFilter = <K extends keyof LoadoutFilters>(key: K, value: LoadoutFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmUncheck, setConfirmUncheck] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const busy = useRef(false);

  const toggle = useCallback(
    async (gearId: number) => {
      const saved = await usePackStore.getState().togglePacked(packId, gearId);
      setMessage(saved ? null : usePackStore.getState().lastError);
    },
    [packId],
  );

  const removeFromPack = useCallback(
    async (gearId: number) => {
      const saved = await usePackStore.getState().setItemInPack(packId, gearId, false);
      setMessage(saved ? null : usePackStore.getState().lastError);
    },
    [packId],
  );

  const deletePack = async () => {
    if (busy.current) return;
    busy.current = true;
    setDeleting(true);
    setMessage(null);
    if (await usePackStore.getState().remove(packId)) {
      // The user may already have left with the system back button.
      if (navigation.isFocused()) navigation.popToTop();
      return;
    }
    busy.current = false;
    setDeleting(false);
    setMessage(usePackStore.getState().lastError);
  };

  const duplicatePack = async () => {
    // The options button stays disabled meanwhile, so a second copy cannot be started.
    setDuplicating(true);
    setMessage(null);
    const copyId = await usePackStore.getState().duplicate(packId);
    setDuplicating(false);
    if (copyId === null) {
      setMessage(usePackStore.getState().lastError);
    } else if (navigation.isFocused()) {
      // In place of the original, so that back returns to My Packs.
      navigation.replace('PackDetail', { packId: copyId });
    }
  };

  const uncheckAll = async () => {
    const saved = await usePackStore.getState().uncheckAll(packId);
    setMessage(saved ? null : usePackStore.getState().lastError);
  };

  const goBack = () => navigation.goBack();
  const valueLine = formatValueLine('Pack value', summary.value, summary.totalCount, currency);
  // Only the list is filtered; totals, progress and "Uncheck all" cover the whole pack.
  const shown = filterLoadout(summary.rows, filters);
  const listRows = toListRows(shown, groupByCategory, (row) => row.gear.category);
  const onRemove = packingMode === 'edit' ? removeFromPack : undefined;

  if (!pack) {
    return (
      <Screen>
        <PillHeader title="Pack" onBack={goBack} />
        {/* While this screen deletes the pack, there is nothing to report. */}
        {deleting ? null : (
          <EmptyState icon="alert-circle-outline" title="Pack not found" message="It may be gone." />
        )}
      </Screen>
    );
  }

  const menu = [
    {
      label: 'Edit pack',
      icon: 'pencil-outline',
      onPress: () => navigation.navigate('PackForm', { mode: 'edit', packId }),
    },
    { label: 'Duplicate', icon: 'content-copy', onPress: duplicatePack },
    ...(summary.packedCount > 0
      ? ([
          {
            label: 'Uncheck all',
            icon: 'checkbox-multiple-blank-outline',
            onPress: () => setConfirmUncheck(true),
          },
        ] as const)
      : []),
    { label: 'Delete pack', icon: 'delete-outline', onPress: () => setConfirmDelete(true) },
  ] as const;

  return (
    <Screen>
      <PillHeader
        title={pack.name}
        onBack={goBack}
        actions={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pack options"
            disabled={deleting || duplicating}
            hitSlop={spacing.md}
            onPress={() => setMenuOpen(true)}
          >
            <MaterialCommunityIcons name="dots-horizontal" size={28} color={colors.text} />
          </Pressable>
        }
      />

      {pinSummary ? (
        <PinnedSummary
          totalGrams={summary.plannedGrams}
          valueLine={valueLine}
          segments={summary.segments}
        />
      ) : null}

      {summary.rows.length > 0 ? (
        <View style={styles.filters}>
          <SearchBar
            value={filters.query}
            onChangeText={(query) => setFilter('query', query)}
            placeholder="Search this pack"
          />
          <FilterChips
            chips={CATEGORY_CHIPS}
            value={filters.category}
            onChange={(category) => setFilter('category', category)}
          />
          <FilterChips
            chips={STATUS_CHIPS}
            value={filters.status}
            onChange={(status) => setFilter('status', status)}
          />
        </View>
      ) : null}

      <FlatList
        data={listRows}
        keyExtractor={(row) =>
          row.type === 'header' ? `header-${row.category}` : String(row.item.id)
        }
        renderItem={({ item: row }) =>
          row.type === 'header' ? (
            <SectionHeader title={row.category} />
          ) : (
            <ChecklistRow row={row.item} onToggle={toggle} onRemove={onRemove} />
          )
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.summary}>
              {pack.description ? <Text style={styles.body}>{pack.description}</Text> : null}
              {pinSummary ? null : (
                <>
                  <View style={styles.figureRow}>
                    <Text style={styles.body}>Total weight</Text>
                    <Text style={styles.figure}>
                      {formatGramsAndKg(summary.plannedGrams, weightFormat)}
                    </Text>
                  </View>
                  {valueLine ? <Text style={styles.value}>{valueLine}</Text> : null}
                </>
              )}
              <View style={styles.figureRow}>
                <Text style={styles.body}>Base weight</Text>
                <Text style={styles.figure}>{formatGramsAndKg(summary.baseGrams, weightFormat)}</Text>
              </View>
              {pinSummary ? null : <CategoryBar segments={summary.segments} />}
              <PackProgressBar summary={summary} />
            </View>
            <PackNotes packId={packId} notes={pack.notes} />
          </View>
        }
        ListEmptyComponent={
          summary.rows.length > 0 ? (
            <NoMatches onClear={() => setFilters(NO_FILTERS)} />
          ) : (
            <Text style={styles.empty}>No gear in this pack yet. Tap Add gear to fill it.</Text>
          )
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />

      <View style={styles.footer}>
        {message ? (
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {message}
          </Text>
        ) : null}
        <Button
          label="Add gear"
          onPress={() => navigation.navigate('SelectGear', { packId })}
          disabled={deleting}
        />
      </View>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable
          accessibilityLabel="Close menu"
          style={styles.backdrop}
          onPress={() => setMenuOpen(false)}
        />
        {/* Just below the header pills. */}
        <View
          style={[styles.menu, { top: insets.top + 64, right: insets.right + spacing.lg }]}
        >
          {menu.map(({ label, icon, onPress }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={() => {
                setMenuOpen(false);
                onPress();
              }}
              style={styles.entry}
            >
              <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
              <Text style={styles.body}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </Modal>

      <ConfirmDialog
        visible={confirmUncheck}
        title="Uncheck all?"
        message="Every item in this pack will be marked as not packed."
        confirmLabel="Uncheck all"
        onCancel={() => setConfirmUncheck(false)}
        onConfirm={() => {
          setConfirmUncheck(false);
          uncheckAll();
        }}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title="Delete pack?"
        message="Your gear stays in the Gear Locker."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deletePack();
        }}
      />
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
  header: {
    gap: spacing.md,
  },
  summary: {
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
  },
  figureRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  figure: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.accent,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  value: {
    ...typography.body,
    color: colors.text,
    textAlign: 'right',
  },
  empty: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    padding: spacing.xl,
  },
  footer: {
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  message: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(21, 39, 43, 0.3)',
  },
  menu: {
    position: 'absolute',
    minWidth: 200,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    elevation: 6,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
}));
