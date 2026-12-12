import { StyleSheet, Text, View } from 'react-native';

import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

export function SidequestsScreen() {
  return (
    <Screen withTabBar>
      <PillHeader title="Sidequests" />
      <View style={styles.body}>
        <Text style={styles.text}>Trail sidequests will appear here.</Text>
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
