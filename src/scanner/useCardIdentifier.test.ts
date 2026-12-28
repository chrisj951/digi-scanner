import { act, renderHook } from '@testing-library/react-native';

import { CardCatalog } from '../cards/CardCatalog';
import { useCardIdentifier } from './useCardIdentifier';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const catalog = new CardCatalog([agumon]);
const lines = [
  { text: 'Rookie', x: 20, y: 20, width: 60, height: 10 },
  { text: 'BT1-010 R', x: 150, y: 20, width: 80, height: 10 },
];

test('identifies and counts a card after repeated reads', async () => {
  const { result } = await renderHook(() => useCardIdentifier(catalog));
  await act(async () => result.current.handleRead(lines));
  expect(result.current).toMatchObject({ card: null, scanCount: 0 });
  await act(async () => result.current.handleRead(lines));
  expect(result.current).toMatchObject({ card: agumon, scanCount: 1 });
});

test('ignores text until the catalog is available', async () => {
  const { result } = await renderHook(() => useCardIdentifier(null));
  await act(async () => {
    result.current.handleRead(lines);
    result.current.handleRead(lines);
  });
  expect(result.current).toMatchObject({ card: null, scanCount: 0 });
});
