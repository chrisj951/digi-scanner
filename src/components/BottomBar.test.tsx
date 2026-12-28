import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BottomBar } from './BottomBar';

test('keeps its content above the system navigation', async () => {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 400, height: 800 },
        insets: { top: 0, left: 0, right: 0, bottom: 34 },
      }}
    >
      <BottomBar>
        <Text>Content</Text>
      </BottomBar>
    </SafeAreaProvider>,
  );
  expect(screen.getByText('Content').parent).toHaveStyle({ paddingBottom: 54 });
});
