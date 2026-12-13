import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScrollView, Switch, Text, View } from 'react-native';

import { OptionPicker } from '@/components/common/OptionPicker';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { SectionHeader } from '@/components/common/SectionHeader';
import { BackupCard } from '@/components/settings/BackupCard';
import { DailyCaloriesSetting } from '@/components/settings/DailyCaloriesSetting';
import { DefaultCategoriesSetting } from '@/components/settings/DefaultCategoriesSetting';
import {
  CURRENCY_SYMBOLS,
  GEAR_VIEW_LABELS,
  PACK_ORDER_LABELS,
  PACKING_MODE_LABELS,
  WEIGHT_FORMAT_LABELS,
} from '@/constants/settings';
import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { Currency, RootStackParamList, Settings } from '@/types';

const TOGGLES = [
  { key: 'darkMode', label: 'Dark mode' },
  { key: 'groupByCategory', label: 'Group gear by category' },
  { key: 'pinSummary', label: 'Pin summary cards' },
] as const;

const keys = <T extends string>(labels: Record<T, string>) => Object.keys(labels) as T[];

export function SettingsScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Settings'>) {
  const { styles, colors } = useStyles();
  const settings = useSettingsStore((state) => state.settings);
  const lastError = useSettingsStore((state) => state.lastError);
  const change = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    useSettingsStore.getState().setSetting(key, value);
  };

  const picker = <K extends 'weightFormat' | 'packOrder' | 'gearView' | 'packingMode'>(
    key: K,
    label: string,
    labels: Record<Settings[K], string>,
  ) => (
    <OptionPicker
      label={label}
      value={settings[key]}
      options={keys(labels)}
      format={(value) => labels[value]}
      onChange={(value) => change(key, value)}
    />
  );

  return (
    <Screen>
      <PillHeader title="Settings" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {lastError ? (
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {lastError}
          </Text>
        ) : null}

        <View style={styles.card}>
          {TOGGLES.map(({ key, label }, index) => (
            <View key={key} style={[styles.toggle, index > 0 && styles.divided]}>
              <Text style={styles.label}>{label}</Text>
              <Switch
                accessibilityLabel={label}
                value={settings[key]}
                onValueChange={(value) => change(key, value)}
                trackColor={{ false: colors.segments[4], true: colors.tabActive }}
                thumbColor={settings[key] ? colors.primary : colors.switchThumb}
              />
            </View>
          ))}
        </View>

        <SectionHeader title="Units & display" />
        <View style={styles.card}>
          {picker('weightFormat', 'Weight format', WEIGHT_FORMAT_LABELS)}
          <View style={styles.divided}>
            {picker('packOrder', 'Pack order', PACK_ORDER_LABELS)}
          </View>
          <View style={styles.divided}>{picker('gearView', 'Gear view', GEAR_VIEW_LABELS)}</View>
          <View style={styles.divided}>
            {picker('packingMode', 'Packing mode', PACKING_MODE_LABELS)}
          </View>
          <View style={styles.divided}>
            <OptionPicker
              label="Currency"
              value={settings.currency}
              options={keys<Currency>(CURRENCY_SYMBOLS)}
              format={(value) => `${value} (${CURRENCY_SYMBOLS[value]})`}
              onChange={(value) => change('currency', value)}
            />
          </View>
        </View>

        <SectionHeader title="Defaults" />
        <View style={styles.card}>
          <DefaultCategoriesSetting
            value={settings.defaultCategories}
            onChange={(value) =>
              useSettingsStore.getState().setSetting('defaultCategories', value)
            }
          />
          <View style={styles.divided}>
            <DailyCaloriesSetting
              value={settings.dailyCalories}
              onChange={(value) => change('dailyCalories', value)}
            />
          </View>
        </View>

        <SectionHeader title="Data" />
        {/* The reset drops every screen that shows old data and lands on My Packs. */}
        <BackupCard onRestored={() => navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] })} />
      </ScrollView>
    </Screen>
  );
}

const useStyles = createThemedStyles((colors) => ({
  content: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  card: {
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.field,
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
  },
  label: {
    ...typography.body,
    flex: 1,
    color: colors.text,
  },
  message: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
}));
