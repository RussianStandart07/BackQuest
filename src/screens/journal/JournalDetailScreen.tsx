import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { SectionHeader } from '@/components/common/SectionHeader';
import { formatCoords } from '@/components/journal/JournalCard';
import { photoUri } from '@/services/imageService';
import { useJournalStore } from '@/store/journalStore';
import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { RootStackParamList } from '@/types';
import { formatJournalDate } from '@/utils/date';

export function JournalDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'JournalDetail'>) {
  const { entryId } = route.params;
  const entry = useJournalStore((state) => state.entries.find((item) => item.id === entryId));
  const goBack = () => navigation.goBack();

  if (!entry) {
    return (
      <Screen>
        <PillHeader title="Entry" onBack={goBack} />
        <EmptyState icon="alert-circle-outline" title="Entry not found" message="It may be gone." />
      </Screen>
    );
  }

  const { latitude, longitude } = entry;

  return (
    <Screen>
      <PillHeader title={entry.questTitle} onBack={goBack} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.photo}>
          <Image
            accessibilityLabel="Journal photo"
            source={{ uri: photoUri(entry.photoPath) }}
            resizeMode="contain"
            style={styles.image}
          />
        </View>
        <Text style={styles.body}>{entry.questDescription}</Text>
        <Text style={styles.meta}>{formatJournalDate(entry.completedAt)}</Text>
        {latitude !== null && longitude !== null ? (
          <Text selectable style={styles.meta}>
            {formatCoords({ latitude, longitude })}
          </Text>
        ) : null}
        {entry.note ? (
          <>
            <SectionHeader title="Note" />
            <Text style={styles.body}>{entry.note}</Text>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  photo: {
    height: 360,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.field,
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  meta: {
    fontSize: 14,
    color: colors.textMuted,
  },
});
