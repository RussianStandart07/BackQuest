import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { PackCard } from '@/components/packs/PackCard';
import { usePackSummaries } from '@/store/packSelectors';
import { spacing } from '@/theme/spacing';
import type { RootStackParamList } from '@/types';

export function PacksListScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const packs = usePackSummaries();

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
        <FlatList
          data={packs}
          keyExtractor={({ pack }) => String(pack.id)}
          renderItem={({ item }) => (
            <PackCard pack={item.pack} summary={item.summary} onPress={open} />
          )}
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
});
