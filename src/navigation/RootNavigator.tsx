import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { GearFormScreen } from '@/screens/gear/GearFormScreen';
import { JournalDetailScreen } from '@/screens/journal/JournalDetailScreen';
import { JournalFormScreen } from '@/screens/journal/JournalFormScreen';
import { PackDetailScreen } from '@/screens/packs/PackDetailScreen';
import { PackFormScreen } from '@/screens/packs/PackFormScreen';
import { SelectGearScreen } from '@/screens/packs/SelectGearScreen';
import { CompleteQuestScreen } from '@/screens/quests/CompleteQuestScreen';
import { colors } from '@/theme/colors';
import type { RootStackParamList } from '@/types';

import { TabNavigator } from './TabNavigator';

const Stack = createNativeStackNavigator<RootStackParamList>();

const theme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    primary: colors.primary,
    text: colors.text,
  },
};

export function RootNavigator() {
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={TabNavigator} />
        <Stack.Screen name="GearForm" component={GearFormScreen} />
        <Stack.Screen name="PackForm" component={PackFormScreen} />
        <Stack.Screen name="PackDetail" component={PackDetailScreen} />
        <Stack.Screen name="SelectGear" component={SelectGearScreen} />
        <Stack.Screen name="CompleteQuest" component={CompleteQuestScreen} />
        <Stack.Screen name="JournalDetail" component={JournalDetailScreen} />
        <Stack.Screen name="JournalForm" component={JournalFormScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
