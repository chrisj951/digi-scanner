import * as Clipboard from 'expo-clipboard';

import { copyText, readCopiedText } from './clipboard';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(), getStringAsync: jest.fn() }));

test('copies and reads text', async () => {
  await copyText('1 BT1-010');
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith('1 BT1-010');
  jest.mocked(Clipboard.getStringAsync).mockResolvedValue('2 BT1-010');
  expect(await readCopiedText()).toBe('2 BT1-010');
});
