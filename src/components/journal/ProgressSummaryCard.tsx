import { Text, View } from 'react-native';

import { radius, spacing } from '@/theme/spacing';
import { createThemedStyles } from '@/theme/useTheme';
import type { Progress } from '@/utils/progress';

/** Deterministic thousands separator, as for weights. */
const grouped = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** The compact card above the journal: hikes, distance and highest point. */
export function ProgressSummaryCard({ progress }: { progress: Progress }) {
  const { styles } = useStyles();
  const { hikes, distanceKm, highestM } = progress;
  const figures = [
    { label: 'Hikes', value: grouped(hikes) },
    // The distances of the quests are estimates.
    { label: 'Distance', value: `≈ ${distanceKm} km` },
    { label: 'Highest point', value: highestM === null ? '—' : `${grouped(highestM)} m` },
  ];

  return (
    <View testID="progress-summary" style={styles.card}>
      {figures.map(({ label, value }) => (
        <View key={label} accessible style={styles.figure}>
          <Text style={styles.value}>{value}</Text>
          <Text style={styles.label}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  card: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.panel,
  },
  figure: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  value: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.accent,
  },
  label: {
    fontSize: 13,
    color: colors.text,
    textAlign: 'center',
  },
}));
