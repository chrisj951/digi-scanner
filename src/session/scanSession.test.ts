import {
  countTopCopies,
  EMPTY_SESSION,
  scanSessionReducer,
  type ScanSessionAction,
} from './scanSession';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };
const patamon = { number: 'BT1-048', name: 'Patamon' };

const scanned: ScanSessionAction[] = [agumon, gabumon, agumon].map((card) => ({
  type: 'scanned',
  card,
}));
const run = (...actions: ScanSessionAction[]) => actions.reduce(scanSessionReducer, EMPTY_SESSION);
const names = (...actions: ScanSessionAction[]) => run(...actions).scans.map((s) => s.card.name);

test('keeps every scan in order, each with its own id', () => {
  expect(run(...scanned).scans).toEqual([
    { id: 1, card: agumon },
    { id: 2, card: gabumon },
    { id: 3, card: agumon },
  ]);
});

test('corrects only the last scan', () => {
  expect(names(...scanned, { type: 'corrected', from: agumon, to: patamon })).toEqual([
    'Agumon',
    'Gabumon',
    'Patamon',
  ]);
});

test('ignores a correction of a card that was already removed', () => {
  const correction = { type: 'corrected', from: agumon, to: patamon } as const;
  expect(names(...scanned, { type: 'copyRemoved' }, correction)).toEqual(['Agumon', 'Gabumon']);
  expect(names(correction)).toEqual([]);
});

test('removes only the copies on top, and can add them back', () => {
  const stack: ScanSessionAction[] = [agumon, gabumon, agumon, patamon, agumon, agumon].map(
    (card) => ({ type: 'scanned', card }),
  );
  const remove = { type: 'copyRemoved' } as const;
  expect(countTopCopies(run(...stack))).toBe(2);

  const removed = run(...stack, remove, remove, remove, remove);
  expect(countTopCopies(removed)).toBe(0);
  expect(removed.scans.map(({ card }) => card.name)).toEqual([
    'Agumon',
    'Gabumon',
    'Agumon',
    'Patamon',
  ]);
  const restored = scanSessionReducer(removed, { type: 'copyAdded' });
  expect(countTopCopies(restored)).toBe(1);
  expect(restored.scans.at(-1)).toEqual({ id: 7, card: agumon });
});

test('has nothing to add or remove before the first scan', () => {
  expect(run({ type: 'copyAdded' }, { type: 'copyRemoved' })).toEqual(EMPTY_SESSION);
  expect(countTopCopies(EMPTY_SESSION)).toBe(0);
});

test('removes one scan and leaves its copies where they are', () => {
  expect(names(...scanned, { type: 'removed', id: 1 })).toEqual(['Gabumon', 'Agumon']);
});

test('starts over when cleared', () => {
  expect(run(...scanned, { type: 'cleared' })).toEqual(EMPTY_SESSION);
});
