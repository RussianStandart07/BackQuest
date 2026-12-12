import { ScrollView, Text, View } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { WeightSummary } from '@/types';
import { formatGramsAndKg } from '@/utils/weight';

import { CategoryBreakdownList } from './CategoryBreakdownList';

export function WeightSummaryCard({ summary }: { summary: WeightSummary }) {
  const { styles } = useStyles();
  const format = useSettingsStore((state) => state.settings.weightFormat);
  const totals = [
    { label: 'Base Weight', grams: summary.base },
    { label: 'Consumable', grams: summary.consumable },
    { label: 'Worn', grams: summary.worn },
    { label: 'Total', grams: summary.total },
  ];

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Weight Summary
      </Text>
      <ScrollView nestedScrollEnabled contentContainerStyle={styles.content}>
        <View style={styles.totals}>
          {totals.map(({ label, grams }) => (
            <View key={label} style={styles.row}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.figure}>{formatGramsAndKg(grams, format)}</Text>
            </View>
          ))}
        </View>
        <CategoryBreakdownList byCategory={summary.byCategory} />
      </ScrollView>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  card: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.panel,
  },
  title: {
    ...typography.button,
    color: colors.text,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.segments[4],
  },
  content: {
    gap: spacing.lg,
    padding: spacing.lg,
  },
  totals: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.segments[4],
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  label: {
    ...typography.body,
    color: colors.text,
  },
  figure: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.accent,
  },
}));
