import { render, screen } from '@testing-library/react-native';

import App from './App';

jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('./src/screens/ScannerScreen', () => {
  const { Text } = jest.requireActual('react-native');
  return { ScannerScreen: () => <Text>Scanner</Text> };
});

test('opens on the scanner', async () => {
  await render(<App />);
  expect(screen.getByText('Scanner')).toBeOnTheScreen();
});
