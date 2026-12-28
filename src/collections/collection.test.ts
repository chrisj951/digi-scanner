import {
  changeCollection,
  countTopCopies,
  createCollection,
  findPositions,
  type CollectionChange,
} from './collection';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };
const patamon = { number: 'BT1-048', name: 'Patamon' };

const scanned: CollectionChange[] = [agumon, gabumon, agumon].map((card) => ({
  type: 'scanned',
  card,
}));
const empty = createCollection('box', 'Box 1');
const run = (...actions: CollectionChange[]) => actions.reduce(changeCollection, empty);
const names = (...actions: CollectionChange[]) => run(...actions).scans.map((s) => s.card.name);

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
  const stack: CollectionChange[] = [agumon, gabumon, agumon, patamon, agumon, agumon].map(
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
  const restored = changeCollection(removed, { type: 'copyAdded' });
  expect(countTopCopies(restored)).toBe(1);
  expect(restored.scans.at(-1)).toEqual({ id: 7, card: agumon });
});

test('has nothing to add or remove before the first scan', () => {
  expect(run({ type: 'copyAdded' }, { type: 'copyRemoved' })).toEqual(empty);
  expect(countTopCopies(empty)).toBe(0);
});

test('removes one scan and leaves its copies where they are', () => {
  expect(names(...scanned, { type: 'removed', scanId: 1 })).toEqual(['Gabumon', 'Agumon']);
});

test('continues from the card on top when scanning starts again', () => {
  const session = run(...scanned, { type: 'removed', scanId: 3 }, { type: 'scanningStarted' });
  expect(session.lastScanned).toEqual(gabumon);
  expect(run({ type: 'scanningStarted' }).lastScanned).toBeNull();
});

test('finds the places of a card, counted from the bottom', () => {
  expect(findPositions(run(...scanned), agumon.number)).toEqual([1, 3]);
  expect(findPositions(run(...scanned), patamon.number)).toEqual([]);
});
