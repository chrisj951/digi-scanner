import { renderHook } from '@testing-library/react-native';

import { CardCatalog } from '../cards/CardCatalog';
import type { Card } from '../cards/types';
import type { StarArea } from './readStarArea';
import { starMark } from './marks';
import { useAreaReader } from './useAreaReader';

jest.mock('./countStars', () => ({ countStars: ([stars]: StarArea) => stars }));

const agumon = { number: 'BT1-010', name: 'Agumon' };
const catalog = new CardCatalog([agumon]);

type Props = { catalog: CardCatalog | null; card: Card | null; scanCount: number };

async function start(initialProps: Props) {
  const onStars = jest.fn();
  const { result, rerender } = await renderHook(
    ({ catalog, ...detection }: Props) => useAreaReader(starMark, catalog, detection, onStars),
    { initialProps },
  );
  let now = 10_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  const show = (stars: number, times: number) => {
    for (let i = 0; i < times; i++) {
      now += 100;
      result.current.handleThumbnail(Array(192).fill(0));
      result.current.handleArea('BT1-010', Uint8Array.of(stars));
    }
  };
  return { onStars, rerender, show };
}

afterEach(() => jest.restoreAllMocks());

test('reports the stars of a card that was seen before it is scanned', async () => {
  const { onStars, rerender, show } = await start({ catalog, card: null, scanCount: 0 });
  show(1, 4);
  expect(onStars).not.toHaveBeenCalled();
  await rerender({ catalog, card: agumon, scanCount: 1 });
  expect(onStars.mock.calls).toEqual([[agumon, 1]]);
});

test('reports the stars of a card that is scanned already', async () => {
  const { onStars, show } = await start({ catalog, card: agumon, scanCount: 1 });
  show(2, 4);
  expect(onStars.mock.calls).toEqual([[agumon, 2]]);
});

test('does nothing without a card list', async () => {
  const { onStars, show } = await start({ catalog: null, card: null, scanCount: 0 });
  show(1, 4);
  expect(onStars).not.toHaveBeenCalled();
});
