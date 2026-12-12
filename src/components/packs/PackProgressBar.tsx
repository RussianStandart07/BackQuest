import { Text, View } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { PackSummary } from '@/types';
import { formatGrams } from '@/utils/weight';

/** Packed count and weight against the plan; the bar shows the share of the weight. */
export function PackProgressBar({ summary }: { summary: PackSummary }) {
  const { styles } = useStyles();
  const format = useSettingsStore((state) => state.settings.weightFormat);
  const { packedCount, totalCount, packedGrams, plannedGrams } = summary;
  const percent = plannedGrams > 0 ? Math.round((packedGrams / plannedGrams) * 100) : 0;

  return (
    <View style={styles.container}>
      <Text accessibilityLiveRegion="polite" style={styles.label}>
        {`Packed ${packedCount}/${totalCount} · ${formatGrams(packedGrams, format)} / ${formatGrams(plannedGrams, format)}`}
      </Text>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={styles.track}
      >
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  container: {
    gap: spacing.sm,
  },
  label: {
    ...typography.body,
    color: colors.text,
  },
  track: {
    height: 12,
    overflow: 'hidden',
    borderRadius: radius.full,
    backgroundColor: colors.segments[4],
  },
  fill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
}));
