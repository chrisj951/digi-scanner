import { renderHook } from '@testing-library/react-native';

import type { Card } from '../cards/types';
import { useRecordScans } from './useRecordScans';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };

type Props = { card: Card | null; scanCount: number; isPaused?: boolean };

async function detect(...steps: Props[]) {
  const dispatch = jest.fn();
  const { rerender } = await renderHook(
    ({ card, scanCount, isPaused = false }: Props) =>
      useRecordScans({ card, scanCount }, dispatch, isPaused),
    { initialProps: { card: null, scanCount: 0 } },
  );
  for (const step of steps) await rerender(step);
  return dispatch.mock.calls.map(([action]) => action);
}

test('records each detected card, including identical ones', async () => {
  const actions = await detect(
    { card: agumon, scanCount: 1 },
    { card: agumon, scanCount: 2 },
    { card: gabumon, scanCount: 3 },
  );
  expect(actions).toEqual([
    { type: 'scanned', card: agumon },
    { type: 'scanned', card: agumon },
    { type: 'scanned', card: gabumon },
  ]);
});

test('does not record a card again when it comes back into view', async () => {
  const actions = await detect(
    { card: agumon, scanCount: 1 },
    { card: null, scanCount: 1 },
    { card: agumon, scanCount: 1 },
  );
  expect(actions).toEqual([{ type: 'scanned', card: agumon }]);
});

test('passes on a corrected card', async () => {
  const actions = await detect({ card: gabumon, scanCount: 1 }, { card: agumon, scanCount: 1 });
  expect(actions[1]).toEqual({ type: 'corrected', from: gabumon, to: agumon });
});

test('skips cards that are detected while paused', async () => {
  const actions = await detect(
    { card: agumon, scanCount: 1 },
    { card: gabumon, scanCount: 2, isPaused: true },
    { card: gabumon, scanCount: 2 },
    { card: gabumon, scanCount: 3 },
  );
  expect(actions).toEqual([
    { type: 'scanned', card: agumon },
    { type: 'scanned', card: gabumon },
  ]);
});
