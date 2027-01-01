import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabIcon } from '../../components/TabIcon';
import { useLastTab } from '../../components/useLastTab.ts';
import type { Tab } from '../../collections/viewSettings.ts';
import { isWindowsApp } from '../../platform/isWindowsApp.ts';

/** Collections are the default, although their tab is the second one. `useLastTab` can open others. */
export const unstable_settings = { anchor: 'index' };

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const handleTabShown = useLastTab();
  return (
    <Tabs
      backBehavior="initialRoute"
      screenListeners={({ route }) => ({
        focus: () => handleTabShown(route.name as Tab),
      })}
      screenOptions={{
        headerStyle: { backgroundColor: '#10141c' },
        headerTintColor: '#ffffff',
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: '#10141c' },
        tabBarStyle: {
          // Without a navigation bar there is no inset, and the default height is too tight.
          height: (isWindowsApp ? 76 : 64) + insets.bottom,
          paddingTop: 4,
          paddingBottom: 8 + insets.bottom,
          backgroundColor: '#1a202c',
          borderTopColor: '#2a3242',
        },
        tabBarActiveTintColor: '#ffb545',
        tabBarInactiveTintColor: '#b8c0cc',
        tabBarLabelStyle: { fontSize: 13 },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="cards"
        options={{
          title: 'Cards',
          tabBarIcon: ({ color }) => <TabIcon shape="card" color={color} />,
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Collections',
          tabBarLabel: 'Collection',
          tabBarIcon: ({ color }) => <TabIcon shape="stack" color={color} />,
        }}
      />
      <Tabs.Screen
        name="decks"
        options={{
          title: 'Decks',
          tabBarIcon: ({ color }) => <TabIcon shape="deck" color={color} />,
        }}
      />
    </Tabs>
  );
}
