import { renderHook } from '@testing-library/react-native';

import type { Card } from '../cards/types';
import { useRecordScans } from './useRecordScans';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };

type Detection = { card: Card | null; scanCount: number };

async function detect(topCard: Card | null, ...steps: Detection[]) {
  const onChange = jest.fn();
  const { rerender } = await renderHook(
    (detection: Detection) => useRecordScans(detection, topCard, onChange),
    { initialProps: { card: null, scanCount: 0 } },
  );
  for (const step of steps) await rerender(step);
  return onChange.mock.calls.map(([change]) => change);
}

test('records each detected card, including identical ones', async () => {
  const changes = await detect(
    null,
    { card: agumon, scanCount: 1 },
    { card: agumon, scanCount: 2 },
    { card: gabumon, scanCount: 3 },
  );
  expect(changes).toEqual([
    { type: 'scanned', card: agumon },
    { type: 'scanned', card: agumon },
    { type: 'scanned', card: gabumon },
  ]);
});

test('does not record a card again when it comes back into view', async () => {
  const changes = await detect(
    null,
    { card: agumon, scanCount: 1 },
    { card: null, scanCount: 1 },
    { card: agumon, scanCount: 1 },
  );
  expect(changes).toEqual([{ type: 'scanned', card: agumon }]);
});

test('passes on a corrected card', async () => {
  const changes = await detect(
    null,
    { card: gabumon, scanCount: 1 },
    { card: agumon, scanCount: 1 },
  );
  expect(changes[1]).toEqual({ type: 'corrected', from: gabumon, to: agumon });
});

describe('when continuing on an existing stack', () => {
  test('skips the top card that is already in the collection, but not its copies', async () => {
    const changes = await detect(
      agumon,
      { card: agumon, scanCount: 1 },
      { card: agumon, scanCount: 2 },
    );
    expect(changes).toEqual([{ type: 'scanned', card: agumon }]);
  });

  test('records a different first card', async () => {
    const changes = await detect(
      agumon,
      { card: gabumon, scanCount: 1 },
      { card: agumon, scanCount: 2 },
    );
    expect(changes).toEqual([
      { type: 'scanned', card: gabumon },
      { type: 'scanned', card: agumon },
    ]);
  });

  test('records a new card that was first mistaken for the top card', async () => {
    const changes = await detect(
      agumon,
      { card: agumon, scanCount: 1 },
      { card: gabumon, scanCount: 1 },
    );
    expect(changes).toEqual([{ type: 'scanned', card: gabumon }]);
  });
});
