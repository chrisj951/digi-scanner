import { act, renderHook, waitFor } from '@testing-library/react-native';

import * as cardStore from './cardStore';
import { useCardCatalog } from './useCardCatalog';

jest.mock('./cardStore', () => {
  const listeners = new Set<() => void>();
  return {
    loadCards: jest.fn(),
    onCardsRefreshed: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tellListeners: () => listeners.forEach((listener) => listener()),
  };
});

const loadCardsMock = jest.mocked(cardStore.loadCards);
const { tellListeners } = cardStore as unknown as { tellListeners: () => void };
const cards = [{ number: 'BT1-010', name: 'Agumon' }];
let warn: jest.SpyInstance;

beforeEach(() => {
  tellListeners(); // Forgets the list of the last test.
  loadCardsMock.mockReset();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => warn.mockRestore());

/** A load whose outcome the test decides. */
function pendingLoad() {
  let succeed!: () => void;
  let fail!: () => void;
  loadCardsMock.mockReturnValueOnce(
    new Promise((resolve, reject) => {
      succeed = () => resolve(cards);
      fail = () => reject(new Error('Offline'));
    }),
  );
  return { succeed, fail };
}

test('goes from loading to ready', async () => {
  const load = pendingLoad();
  const { result } = await renderHook(() => useCardCatalog());
  expect(result.current.status).toBe('loading');

  await act(async () => load.succeed());
  const state = result.current;
  if (state.status !== 'ready') throw new Error(`Unexpected status: ${state.status}`);
  expect(state.catalog.findByNumber('BT1-010')).toEqual(cards[0]);
});

test('can retry after an error', async () => {
  loadCardsMock.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(cards);
  const { result } = await renderHook(() => useCardCatalog());
  await waitFor(() => expect(result.current.status).toBe('error'));

  const state = result.current;
  if (state.status !== 'error') throw new Error(`Unexpected status: ${state.status}`);
  await act(async () => state.retry());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(loadCardsMock).toHaveBeenCalledTimes(2);
});

test('shares the list between screens', async () => {
  loadCardsMock.mockResolvedValueOnce(cards);
  const first = await renderHook(() => useCardCatalog());
  await waitFor(() => expect(first.result.current.status).toBe('ready'));
  const statuses: string[] = [];
  await renderHook(() => statuses.push(useCardCatalog().status));
  expect(statuses[0]).toBe('ready');
  expect(loadCardsMock).toHaveBeenCalledTimes(1);
});

test('loads the list again after a refresh', async () => {
  loadCardsMock
    .mockResolvedValueOnce(cards)
    .mockResolvedValueOnce([...cards, { number: 'BT1-029', name: 'Gabumon' }]);
  const { result } = await renderHook(() => useCardCatalog());
  const size = () => result.current.status === 'ready' && result.current.catalog.size;
  await waitFor(() => expect(size()).toBe(1));
  await act(async () => tellListeners());
  await waitFor(() => expect(size()).toBe(2));
});

test.each(['succeed', 'fail'] as const)(
  'ignores a load that %ss after unmount',
  async (outcome) => {
    const load = pendingLoad();
    const { result, unmount } = await renderHook(() => useCardCatalog());
    await unmount();
    await act(async () => load[outcome]());
    expect(result.current.status).toBe('loading');
  },
);
