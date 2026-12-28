import { renderHook } from '@testing-library/react-native';

import { useScanSession } from './ScanSessionProvider';

test('explains when the provider is missing', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(renderHook(() => useScanSession())).rejects.toThrow(
    'useScanSession must be used inside a ScanSessionProvider',
  );
  jest.restoreAllMocks();
});
