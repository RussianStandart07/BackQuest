import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { FlatList, StyleSheet, Switch, Text, View } from 'react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { ERROR_COLOR } from '@/components/common/TextField';
import { useGearStore } from '@/store/gearStore';
import { usePackStore } from '@/store/packStore';
import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { RootStackParamList } from '@/types';
import { formatItemWeight } from '@/utils/weight';

export function SelectGearScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'SelectGear'>) {
  const { packId } = route.params;
  const items = useGearStore((state) => state.items);
  const rows = usePackStore((state) => state.rows);
  const [message, setMessage] = useState<string | null>(null);
  const selected = new Set(
    rows.filter((row) => row.packId === packId).map((row) => row.gearItemId),
  );

  const setInPack = async (gearId: number, inPack: boolean) => {
    const saved = await usePackStore.getState().setItemInPack(packId, gearId, inPack);
    setMessage(saved ? null : usePackStore.getState().lastError);
  };

  return (
    <Screen>
      <PillHeader title="Select gear" onBack={() => navigation.goBack()} />
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.message}>
          {message}
        </Text>
      ) : null}
      {items.length === 0 ? (
        <EmptyState
          icon="clipboard-text"
          title="No gear yet"
          message="Add gear to your Gear Locker first, then select it here."
        />
      ) : (
        <FlatList
          data={items}
          extraData={rows}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.info}>
                <Text numberOfLines={2} style={styles.name}>
                  {item.name}
                </Text>
                <Text numberOfLines={1} style={styles.detail}>
                  {`${item.category} · ${formatItemWeight(item.weightGrams)}`}
                </Text>
              </View>
              <Switch
                accessibilityLabel={item.name}
                value={selected.has(item.id)}
                onValueChange={(value) => setInPack(item.id, value)}
                trackColor={{ false: colors.segments[4], true: colors.tabActive }}
                thumbColor={selected.has(item.id) ? colors.primary : colors.background}
              />
            </View>
          )}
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
    paddingBottom: spacing.lg,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.itemCard,
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    ...typography.button,
    color: colors.text,
  },
  detail: {
    fontSize: 14,
    color: colors.textMuted,
  },
  message: {
    ...typography.body,
    color: ERROR_COLOR,
    textAlign: 'center',
    paddingTop: spacing.md,
  },
});
