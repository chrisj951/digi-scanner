import { act, renderHook } from '@testing-library/react-native';

import { CardCatalog } from '../cards/CardCatalog';
import { useCardIdentifier } from './useCardIdentifier';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const catalog = new CardCatalog([agumon]);
const lines = [
  { text: 'Rookie', x: 20, y: 20, width: 60, height: 10 },
  { text: 'BT1-010 R', x: 150, y: 20, width: 80, height: 10 },
];

let now = 0;

beforeEach(() => {
  now = 10_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});

afterEach(() => jest.restoreAllMocks());

test('identifies and counts a card each time one is placed', async () => {
  const { result } = await renderHook(() => useCardIdentifier(catalog));
  const show = (brightness: number[]) =>
    act(async () => {
      now += 100;
      result.current.handleThumbnail(brightness);
      result.current.handleRead(lines);
    });

  await show([0, 0, 0]);
  for (let count = 1; count <= 2; count++) {
    await show([0, 0, 200]);
    await show([0, 0, 0]);
    expect(result.current.scanCount).toBe(count - 1);
    for (let i = 0; i < 5; i++) await show([0, 0, 0]);
    expect(result.current).toMatchObject({ card: agumon, scanCount: count });
  }
});

test('does not count before there is a picture', async () => {
  const { result } = await renderHook(() => useCardIdentifier(catalog));
  await act(async () => result.current.handleRead(lines));
  expect(result.current).toMatchObject({ card: null, scanCount: 0 });
});

test('ignores text until the catalog is available', async () => {
  const { result } = await renderHook(() => useCardIdentifier(null));
  await act(async () => {
    result.current.handleRead(lines);
    result.current.handleRead(lines);
  });
  expect(result.current).toMatchObject({ card: null, scanCount: 0 });
});
