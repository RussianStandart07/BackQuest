import { Text, View } from 'react-native';

import { CategoryBar } from '@/components/packs/CategoryBar';
import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { CategorySegment } from '@/types';
import { formatGramsAndKg } from '@/utils/weight';

interface PinnedSummaryProps {
  totalGrams: number;
  /** For example "Gear value €149.90"; null when nothing is priced. */
  valueLine: string | null;
  segments: CategorySegment[];
}

/** The compact card that stays above a scrolling list: total weight, value and category bar. */
export function PinnedSummary({ totalGrams, valueLine, segments }: PinnedSummaryProps) {
  const { styles } = useStyles();
  const format = useSettingsStore((state) => state.settings.weightFormat);

  return (
    <View testID="pinned-summary" style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.body}>Total weight</Text>
        <Text style={styles.figure}>{formatGramsAndKg(totalGrams, format)}</Text>
      </View>
      {valueLine ? <Text style={styles.value}>{valueLine}</Text> : null}
      <CategoryBar segments={segments} />
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  card: {
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.panel,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  figure: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.accent,
  },
  value: {
    ...typography.body,
    color: colors.text,
    textAlign: 'right',
  },
}));
