import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ScanSessionProvider } from '../session/ScanSessionProvider';

export default function RootLayout() {
  return (
    <ScanSessionProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#10141c' },
          headerTintColor: '#ffffff',
          contentStyle: { backgroundColor: '#10141c' },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="scanned" options={{ title: 'Scanned cards' }} />
      </Stack>
      <StatusBar style="light" />
    </ScanSessionProvider>
  );
}
