import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { JournalCard } from '@/components/journal/JournalCard';
import { useJournalStore } from '@/store/journalStore';
import { spacing } from '@/theme/spacing';
import type { RootStackParamList } from '@/types';

export function JournalScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const entries = useJournalStore((state) => state.entries);

  const open = useCallback(
    (entryId: number) => navigation.navigate('JournalDetail', { entryId }),
    [navigation],
  );

  return (
    <Screen withTabBar>
      <PillHeader title="Journal" />
      {entries.length === 0 ? (
        <EmptyState
          icon="book-open-variant"
          title="No entries yet"
          message="Complete a sidequest with a photo to start your journal."
        />
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(entry) => String(entry.id)}
          renderItem={({ item }) => <JournalCard entry={item} onPress={open} />}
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
