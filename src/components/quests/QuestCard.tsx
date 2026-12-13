import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Text, View } from 'react-native';

import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { Sidequest } from '@/types';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function QuestCard({ quest }: { quest: Sidequest }) {
  const { styles, colors } = useStyles();
  // Deterministic thousands separator, as for weights.
  const elevation = String(quest.elevationM).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const details: { icon: IconName; text: string }[] = [
    { icon: 'map-marker-outline', text: quest.place ? `${quest.place}, ${elevation} m` : `${elevation} m` },
    { icon: 'image-filter-hdr', text: quest.mountainRange },
    { icon: 'map-marker-distance', text: `≈ ${quest.distanceKm} km` },
    { icon: 'clock-outline', text: quest.days === 1 ? 'Day hike' : `${quest.days} days` },
    { icon: 'speedometer', text: quest.difficulty },
  ];

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {quest.title}
      </Text>
      <Text style={styles.body}>{quest.description}</Text>
      <View style={styles.details}>
        {details.map(({ icon, text }) => (
          <View key={icon} style={styles.detail}>
            <MaterialCommunityIcons name={icon} size={20} color={colors.accent} />
            <Text style={[styles.body, styles.detailText]}>{text}</Text>
          </View>
        ))}
      </View>
      {quest.note ? <Text style={styles.note}>{quest.note}</Text> : null}
      <Text style={styles.reminder}>
        Check current trail closures and overnight rules before you go.
      </Text>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  details: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.field,
  },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  detailText: {
    flex: 1,
  },
  note: {
    ...typography.body,
    fontWeight: '600',
    color: colors.accent,
  },
  reminder: {
    fontSize: 13,
    color: colors.textMuted,
  },
}));
