import { renderHook } from '@testing-library/react-native';

import { useCollections } from './CollectionsProvider';

jest.mock('./collectionStore', () => ({}));

test('explains when the provider is missing', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(renderHook(() => useCollections())).rejects.toThrow(
    'useCollections must be used inside a CollectionsProvider',
  );
  jest.restoreAllMocks();
});
