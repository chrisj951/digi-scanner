import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { CollectionsProvider } from '../collections/CollectionsProvider';
import { DriveProvider } from '../drive/DriveProvider';
import { usePriceUpdates } from '../prices/usePriceUpdates.ts';

export default function RootLayout() {
  usePriceUpdates();
  return (
    <GestureHandlerRootView>
      <CollectionsProvider>
        <DriveProvider>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: '#10141c' },
              headerTintColor: '#ffffff',
              contentStyle: { backgroundColor: '#10141c' },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ title: 'Collections', headerShown: false }} />
            <Stack.Screen name="settings" options={{ title: 'Settings' }} />
            <Stack.Screen name="drive" options={{ title: 'Google Drive' }} />
            <Stack.Screen name="new" options={{ title: 'New collection' }} />
            <Stack.Screen name="import" options={{ title: 'Import collection' }} />
            <Stack.Screen name="card/[number]" options={{ title: 'Card' }} />
            <Stack.Screen name="collection/[id]/index" options={{ title: '' }} />
            <Stack.Screen name="collection/[id]/diff" options={{ title: 'Diff' }} />
            <Stack.Screen name="collection/[id]/export" options={{ title: 'Export collection' }} />
            <Stack.Screen name="collection/[id]/image" options={{ title: 'Export as image' }} />
            <Stack.Screen
              name="collection/[id]/statistics"
              options={{ title: 'Deck statistics' }}
            />
            <Stack.Screen
              name="collection/[id]/unpriced"
              options={{ title: 'Cards without a price' }}
            />
            <Stack.Screen name="collection/[id]/unowned" options={{ title: 'Unowned cards' }} />
            <Stack.Screen name="collection/[id]/rename" options={{ title: 'Rename collection' }} />
            <Stack.Screen name="collection/[id]/color" options={{ title: 'Deck box color' }} />
            <Stack.Screen name="collection/[id]/add" options={{ title: 'Add a card' }} />
            <Stack.Screen name="collection/[id]/add/[number]" options={{ title: 'Card' }} />
            <Stack.Screen name="collection/[id]/scan" options={{ headerShown: false }} />
            <Stack.Screen name="collection/[id]/card/[number]" options={{ title: '' }} />
          </Stack>
          <StatusBar style="light" />
        </DriveProvider>
      </CollectionsProvider>
    </GestureHandlerRootView>
  );
}
