import { renderHook } from '@testing-library/react-native';

import { CardCatalog } from '../cards/CardCatalog';
import type { Card } from '../cards/types';
import { useStarReader } from './useStarReader';

const mockCountStars = jest.fn();
jest.mock('./countStars', () => ({ countStars: () => mockCountStars() }));

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };
const catalog = new CardCatalog([agumon, gabumon]);

type Props = { catalog: CardCatalog | null; card: Card | null; scanCount: number };

async function start(initialProps: Props) {
  const onStars = jest.fn();
  const { result, rerender } = await renderHook(
    ({ catalog, ...detection }: Props) => useStarReader(catalog, detection, onStars),
    { initialProps },
  );
  const read = (text: string, times = 3) => {
    for (let i = 0; i < times; i++) result.current(text, []);
  };
  return { onStars, rerender, read };
}

beforeEach(() => mockCountStars.mockReset().mockReturnValue(1));

test('reports the stars of every scan once', async () => {
  const { onStars, rerender, read } = await start({ catalog, card: agumon, scanCount: 1 });
  read('BT1-O10', 10);
  expect(onStars.mock.calls).toEqual([[agumon, 1]]);
  // Nothing is left to find out, so it doesn't look at the picture anymore.
  expect(mockCountStars).toHaveBeenCalledTimes(3);

  mockCountStars.mockReturnValue(0);
  await rerender({ catalog, card: agumon, scanCount: 2 });
  read('BT1-010');
  expect(onStars.mock.lastCall).toEqual([agumon, 0]);
});

test('starts again when a card was corrected', async () => {
  const { onStars, rerender, read } = await start({ catalog, card: agumon, scanCount: 1 });
  read('BT1-010', 2);
  await rerender({ catalog, card: gabumon, scanCount: 1 });
  read('BT1-029', 2);
  expect(onStars).not.toHaveBeenCalled();
  read('BT1-029', 1);
  expect(onStars.mock.calls).toEqual([[gabumon, 1]]);
});

test('ignores other cards, and everything while no card is scanned', async () => {
  const { onStars, rerender, read } = await start({ catalog, card: agumon, scanCount: 1 });
  read('BT1-029');
  await rerender({ catalog, card: null, scanCount: 1 });
  read('BT1-010');
  await rerender({ catalog: null, card: agumon, scanCount: 1 });
  read('BT1-010');
  expect(onStars).not.toHaveBeenCalled();
});
