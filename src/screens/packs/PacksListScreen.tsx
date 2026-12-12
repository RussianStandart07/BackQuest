import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { NoMatches } from '@/components/common/NoMatches';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { SearchBar } from '@/components/common/SearchBar';
import { PackCard } from '@/components/packs/PackCard';
import { usePackSummaries } from '@/store/packSelectors';
import { spacing } from '@/theme/spacing';
import type { RootStackParamList } from '@/types';
import { filterPacks } from '@/utils/search';

export function PacksListScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const packs = usePackSummaries();
  const [query, setQuery] = useState('');
  const shown = useMemo(() => filterPacks(packs, query), [packs, query]);

  const open = useCallback(
    (packId: number) => navigation.navigate('PackDetail', { packId }),
    [navigation],
  );

  return (
    <Screen withTabBar>
      <PillHeader title="My Packs" />
      {packs.length === 0 ? (
        <EmptyState
          icon="bag-personal"
          title="No packs yet"
          message="Tap + and choose New pack to plan your first trip."
        />
      ) : (
        <>
          <View style={styles.search}>
            <SearchBar value={query} onChangeText={setQuery} placeholder="Search packs" />
          </View>
          <FlatList
            data={shown}
            keyExtractor={({ pack }) => String(pack.id)}
            renderItem={({ item }) => (
              <PackCard pack={item.pack} summary={item.summary} onPress={open} />
            )}
            ListEmptyComponent={<NoMatches onClear={() => setQuery('')} />}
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
  search: {
    paddingTop: spacing.md,
  },
  list: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
});
