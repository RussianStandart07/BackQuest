import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';

import { GearLockerScreen } from '@/screens/gear/GearLockerScreen';
import { JournalScreen } from '@/screens/journal/JournalScreen';
import { PacksListScreen } from '@/screens/packs/PacksListScreen';
import { SidequestsScreen } from '@/screens/quests/SidequestsScreen';
import type { TabParamList } from '@/types';

import { FloatingTabBar } from './FloatingTabBar';

const Tab = createBottomTabNavigator<TabParamList>();

const renderTabBar = (props: BottomTabBarProps) => <FloatingTabBar {...props} />;

export function TabNavigator() {
  return (
    <Tab.Navigator
      initialRouteName="MyPacks"
      screenOptions={{ headerShown: false }}
      tabBar={renderTabBar}
    >
      <Tab.Screen name="MyPacks" component={PacksListScreen} />
      <Tab.Screen name="GearLocker" component={GearLockerScreen} />
      <Tab.Screen name="Sidequests" component={SidequestsScreen} />
      <Tab.Screen name="Journal" component={JournalScreen} />
    </Tab.Navigator>
  );
}
