import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ScannerScreen } from './src/screens/ScannerScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <ScannerScreen />
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
