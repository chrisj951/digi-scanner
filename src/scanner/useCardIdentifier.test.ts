import { act, renderHook } from '@testing-library/react-native';

import { CardCatalog } from '../cards/CardCatalog';
import { useCardIdentifier } from './useCardIdentifier';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const catalog = new CardCatalog([agumon]);

test('identifies a card after repeated reads', async () => {
  const { result } = await renderHook(() => useCardIdentifier(catalog));
  await act(async () => result.current.handleText('BT1-010 R'));
  expect(result.current.card).toBeNull();
  await act(async () => result.current.handleText('BT1-010 R'));
  expect(result.current.card).toEqual(agumon);
});

test('ignores text until the catalog is available', async () => {
  const { result } = await renderHook(() => useCardIdentifier(null));
  await act(async () => {
    result.current.handleText('BT1-010');
    result.current.handleText('BT1-010');
  });
  expect(result.current.card).toBeNull();
});
