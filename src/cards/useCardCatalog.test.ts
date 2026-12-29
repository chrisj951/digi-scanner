import { act, renderHook, waitFor } from '@testing-library/react-native';

import { loadCards, onCardsRefreshed } from './cardStore';
import { useCardCatalog } from './useCardCatalog';

jest.mock('./cardStore', () => ({
  loadCards: jest.fn(),
  onCardsRefreshed: jest.fn(() => () => {}),
}));

const loadCardsMock = jest.mocked(loadCards);
const cards = [{ number: 'BT1-010', name: 'Agumon' }];
let warn: jest.SpyInstance;

beforeEach(() => {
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

test('loads the list again after a refresh', async () => {
  loadCardsMock
    .mockResolvedValueOnce(cards)
    .mockResolvedValueOnce([...cards, { number: 'BT1-029', name: 'Gabumon' }]);
  const { result } = await renderHook(() => useCardCatalog());
  const size = () => result.current.status === 'ready' && result.current.catalog.size;
  await waitFor(() => expect(size()).toBe(1));
  await act(async () => jest.mocked(onCardsRefreshed).mock.lastCall![0]());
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
