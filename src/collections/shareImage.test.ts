import { shareAsync } from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { shareImage } from './shareImage';

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///a.jpg') }));

test('shares a picture of the view', async () => {
  const view = { current: null };
  await shareImage(view);
  expect(captureRef).toHaveBeenCalledWith(view, { format: 'jpg', quality: 0.9 });
  expect(shareAsync).toHaveBeenCalledWith(
    'file:///a.jpg',
    expect.objectContaining({ mimeType: 'image/jpeg' }),
  );
});
