import { StyleSheet, Text, View } from 'react-native';

import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

export function GearLockerScreen() {
  return (
    <Screen withTabBar>
      <PillHeader title="Gear Locker" />
      <View style={styles.body}>
        <Text style={styles.text}>Your gear will appear here.</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
