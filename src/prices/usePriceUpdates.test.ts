import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { updatePrices } from './priceStore';
import { usePriceUpdates } from './usePriceUpdates';

jest.mock('./priceStore', () => ({ updatePrices: jest.fn() }));

test('updates the prices at the start and when the app is returned to', async () => {
  let changeAppState!: (state: AppStateStatus) => void;
  const remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    changeAppState = listener as typeof changeAppState;
    return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  const { unmount } = await renderHook(() => usePriceUpdates());
  expect(updatePrices).toHaveBeenCalledTimes(1);
  await act(async () => changeAppState('background'));
  expect(updatePrices).toHaveBeenCalledTimes(1);
  await act(async () => changeAppState('active'));
  expect(updatePrices).toHaveBeenCalledTimes(2);
  await unmount();
  expect(remove).toHaveBeenCalledTimes(1);
});
