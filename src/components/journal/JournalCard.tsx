import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { photoUri } from '@/services/imageService';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { Coords, JournalEntry } from '@/types';
import { formatJournalDate } from '@/utils/date';

/** Five decimals are about one metre. */
export function formatCoords({ latitude, longitude }: Coords): string {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

interface JournalCardProps {
  entry: JournalEntry;
  onPress: (entryId: number) => void;
  onEdit: (entryId: number) => void;
}

export const JournalCard = memo(function JournalCard({ entry, onPress, onEdit }: JournalCardProps) {
  const { styles, colors } = useStyles();
  const { latitude, longitude, photoPath } = entry;

  return (
    <View style={styles.card}>
      {/* Siblings rather than nested, so that a screen reader can reach both actions. */}
      <Pressable accessibilityRole="button" onPress={() => onPress(entry.id)} style={styles.main}>
        {photoPath ? (
          <Image
            testID="journal-thumbnail"
            source={{ uri: photoUri(photoPath) }}
            resizeMethod="resize"
            style={styles.thumbnail}
          />
        ) : (
          <View testID="journal-no-photo" style={[styles.thumbnail, styles.placeholder]}>
            <MaterialCommunityIcons name="image-off-outline" size={28} color={colors.textMuted} />
          </View>
        )}
        <View style={styles.text}>
          <Text numberOfLines={2} style={styles.title}>
            {entry.title}
          </Text>
          <Text style={styles.meta}>{formatJournalDate(entry.completedAt)}</Text>
          {latitude !== null && longitude !== null ? (
            <Text style={styles.meta}>{formatCoords({ latitude, longitude })}</Text>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${entry.title}`}
        hitSlop={spacing.sm}
        onPress={() => onEdit(entry.id)}
        style={styles.edit}
      >
        <MaterialCommunityIcons name="pencil-outline" size={22} color={colors.accent} />
      </Pressable>
    </View>
  );
});

const useStyles = createThemedStyles((colors) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: radius.md,
    backgroundColor: colors.field,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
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
  edit: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
}));
