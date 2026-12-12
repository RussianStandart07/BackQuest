import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { photoUri } from '@/services/imageService';
import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { Coords, JournalEntry } from '@/types';
import { formatJournalDate } from '@/utils/date';

/** Five decimals are about one metre. */
export function formatCoords({ latitude, longitude }: Coords): string {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

interface JournalCardProps {
  entry: JournalEntry;
  onPress: (entryId: number) => void;
}

export const JournalCard = memo(function JournalCard({ entry, onPress }: JournalCardProps) {
  const { latitude, longitude } = entry;

  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(entry.id)} style={styles.card}>
      <Image
        source={{ uri: photoUri(entry.photoPath) }}
        resizeMethod="resize"
        style={styles.thumbnail}
      />
      <View style={styles.text}>
        <Text numberOfLines={2} style={styles.title}>
          {entry.questTitle}
        </Text>
        <Text style={styles.meta}>{formatJournalDate(entry.completedAt)}</Text>
        {latitude !== null && longitude !== null ? (
          <Text style={styles.meta}>{formatCoords({ latitude, longitude })}</Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: radius.md,
    backgroundColor: colors.field,
  },
  text: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    ...typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  meta: {
    fontSize: 14,
    color: colors.textMuted,
  },
});
