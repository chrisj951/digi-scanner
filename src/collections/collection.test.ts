import type { Card, Stars } from '../cards/types';
import {
  changeCollection,
  countLastScanned,
  findLastCopy,
  type Collection,
  createCollection,
  findPositions,
  putCollection,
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

test('remembers when cards were added by name, but only in a deck', () => {
  const add = (isDeck: boolean) =>
    (
      [
        { type: 'scanned', card: agumon },
        { type: 'scanned', card: gabumon, plannedAt: 5 },
        { type: 'scanned', card: gabumon, plannedAt: 6 },
        { type: 'copyAdded' },
      ] as const
    )
      .reduce(changeCollection, createCollection('id', 'Name', [], isDeck))
      .scans.map(({ plannedAt }) => plannedAt);
  expect(add(true)).toEqual([undefined, 5, 6, undefined]);
  expect(add(false)).toEqual([undefined, undefined, undefined, undefined]);
  expect(createCollection('id', 'Name', [agumon], false, 5).scans).toEqual([
    { id: 1, card: agumon },
  ]);
});

test('keeps the order and color of a deck whose cards are moved to a collection', () => {
  const deck = changeCollection(createCollection('deck', 'Deck', [gabumon, agumon], true), {
    type: 'scanned',
    card: agumon,
    plannedAt: 5,
    takenFromId: 'other',
  });
  const moved = changeCollection(deck, { type: 'cardsMovedOut', toId: 'box' });
  expect(moved).toEqual({
    ...deck,
    scans: [
      { id: 1, card: gabumon, plannedAt: 0, takenFromId: 'box' },
      { id: 2, card: agumon, plannedAt: 0, takenFromId: 'box' },
      { id: 3, card: agumon, plannedAt: 5, takenFromId: 'other' },
    ],
  });
  const colored = changeCollection(deck, { type: 'deckColorPicked', color: 'red' });
  expect(colored).toEqual({ ...deck, deckColor: 'red' });
});

const removeCopy = (collection: Collection) =>
  changeCollection(collection, { type: 'removed', scanId: findLastCopy(collection)!.id });

test('counts and removes copies anywhere in a deck', () => {
  const removed = removeCopy(createCollection('deck', 'Deck', [agumon, gabumon, agumon], true));
  expect(removed.scans.map(({ id }) => id)).toEqual([1, 2]);
  expect(countLastScanned(removed)).toBe(1);
  const removedAll = removeCopy(removed);
  expect(removedAll.scans.map(({ id }) => id)).toEqual([2]);
  expect(findLastCopy(removedAll)).toBeUndefined();
});

test('ignores a correction of a card that was already removed', () => {
  const correction = { type: 'corrected', from: agumon, to: patamon } as const;
  expect(names(...scanned, { type: 'removed', scanId: 3 }, correction)).toEqual([
    'Agumon',
    'Gabumon',
  ]);
  expect(names(correction)).toEqual([]);
});

test('removes only the copies on top, and can add them back', () => {
  const stack: CollectionChange[] = [agumon, gabumon, agumon, patamon, agumon, agumon].map(
    (card) => ({ type: 'scanned', card }),
  );
  expect(countLastScanned(run(...stack))).toBe(2);

  const removed = removeCopy(removeCopy(run(...stack)));
  expect(findLastCopy(removed)).toBeUndefined();
  expect(countLastScanned(removed)).toBe(0);
  expect(removed.scans.map(({ card }) => card.name)).toEqual([
    'Agumon',
    'Gabumon',
    'Agumon',
    'Patamon',
  ]);
  const restored = changeCollection(removed, { type: 'copyAdded' });
  expect(countLastScanned(restored)).toBe(1);
  expect(restored.scans.at(-1)).toEqual({ id: 7, card: agumon });
});

test('counts and removes only copies with the same art', () => {
  const other = { ...agumon, art: 2 };
  for (const isDeck of [false, true]) {
    const cards = createCollection('box', 'Box', [other, agumon, other], isDeck);
    expect(countLastScanned(cards)).toBe(isDeck ? 2 : 1);
    const added = changeCollection(cards, { type: 'scanned', card: agumon });
    expect(countLastScanned(added)).toBe(isDeck ? 2 : 1);
    const removed = removeCopy(added);
    expect(removed.scans).toEqual(cards.scans);
  }
});

test('has nothing to add or remove before the first scan', () => {
  expect(run({ type: 'copyAdded' })).toEqual(empty);
  expect(countLastScanned(empty)).toBe(0);
});

test('removes one scan and leaves its copies where they are', () => {
  expect(names(...scanned, { type: 'removed', scanId: 1 })).toEqual(['Gabumon', 'Agumon']);
});

test('continues from the card on top when scanning starts again', () => {
  const session = run(...scanned, { type: 'scanningStarted', topCard: gabumon });
  expect(session.lastScanned).toEqual(gabumon);
  expect(run(...scanned, { type: 'scanningStarted', topCard: null }).lastScanned).toBeNull();
});

test('finds the places of a card, counted from the bottom', () => {
  expect(findPositions(run(...scanned), agumon.number)).toEqual([1, 3]);
  expect(findPositions(run(...scanned), patamon.number)).toEqual([]);
});

describe('putting in a collection from elsewhere', () => {
  const box1 = createCollection('1', 'Box 1');
  const box2 = createCollection('2', 'Box 2');

  test('adds a new one at the end', () => {
    expect(putCollection([box1], box2)).toEqual([box1, box2]);
  });

  test('replaces the one with the same id in place', () => {
    const newer = { ...box1, name: 'BOX 1' };
    expect(putCollection([box1, box2], newer)).toEqual([newer, box2]);
  });

  test('keeps names unique', () => {
    const other = createCollection('3', 'box 1');
    const [, , first, second] = putCollection(putCollection([box1, box2], other), {
      ...other,
      id: '4',
    });
    expect([first.name, second.name]).toEqual(['box 1 (2)', 'box 1 (3)']);
  });
});

describe('swapping the art', () => {
  const swapped = (art: number, ...scanIds: number[]): CollectionChange => ({
    type: 'artSwapped',
    scanIds,
    art,
  });

  test('changes only that card, which keeps its place', () => {
    const stack = run(...scanned);
    expect(changeCollection(stack, swapped(4, 1))).toEqual({
      ...stack,
      scans: [{ id: 1, card: { ...agumon, art: 4 } }, ...stack.scans.slice(1)],
    });
  });

  test('can go back to the normal art', () => {
    const stack = run(...scanned);
    const other = changeCollection(stack, swapped(2, 1));
    expect(changeCollection(other, swapped(0, 1))).toEqual(stack);
  });

  test.each([1, 'SP'] as const)('keeps the stars that were scanned: %s', (stars) => {
    const starred = run({ type: 'scanned', card: { ...agumon, stars } });
    const other = changeCollection(starred, swapped(3, 1));
    expect(other.scans[0].card).toEqual({ ...agumon, stars, art: 3 });
    const normal = changeCollection(other, swapped(0, 1));
    expect(normal.scans[0].card).toEqual({ ...agumon, stars, art: 0 });
    expect(changeCollection(normal, swapped(stars === 1 ? 1 : 2, 1))).toEqual(starred);
  });

  test('of the last scan also applies to copies added after it', () => {
    const { scans } = run(...scanned, swapped(2, 3), { type: 'copyAdded' });
    expect(scans.map(({ card }) => card.art)).toEqual([undefined, undefined, 2, 2]);
  });
});

describe('a recognized art', () => {
  const recognized = (card: Card, ...arts: number[]): CollectionChange => ({
    type: 'artRecognized',
    card,
    arts,
  });

  test('belongs to the last scan only, and to copies of it', () => {
    const { scans } = run(...scanned, recognized(agumon, 3), { type: 'copyAdded' });
    expect(scans.map(({ card }) => card.art)).toEqual([undefined, undefined, 3, 3]);
  });

  test('changes nothing if the card already has one that looks the same', () => {
    const normal = run(...scanned);
    expect(changeCollection(normal, recognized(agumon, 0, 4))).toBe(normal);
    const picked = run(...scanned, recognized(agumon, 4));
    expect(changeCollection(picked, recognized(agumon, 0, 4))).toBe(picked);
  });

  test('is ignored if the card was already removed', () => {
    const stack = run(...scanned);
    expect(changeCollection(stack, recognized(patamon, 1))).toBe(stack);
  });

  test('is kept when the stars are counted later, and wins over them', () => {
    const starsCounted = { type: 'starsCounted', card: agumon, stars: 1 } as const;
    const same = run(...scanned, recognized(agumon, 1), starsCounted);
    expect(same.lastScanned).toEqual({ ...agumon, stars: 1 });
    const other = run(...scanned, recognized(agumon, 3), starsCounted);
    expect(other.lastScanned).toEqual({ ...agumon, stars: 1, art: 3 });
  });
});

describe('counted stars', () => {
  const counted = (card: Card, stars: Stars): CollectionChange => ({
    type: 'starsCounted',
    card,
    stars,
  });

  test('belong to the last scan only, and to copies of it', () => {
    const { scans } = run(...scanned, counted(agumon, 1), { type: 'copyAdded' });
    expect(scans.map(({ card }) => card.stars)).toEqual([undefined, undefined, 1, 1]);
  });

  test('can be corrected, but change nothing if they are the same', () => {
    const none = run(...scanned);
    expect(changeCollection(none, counted(agumon, 0))).toBe(none);
    const one = changeCollection(none, counted(agumon, 1));
    expect(changeCollection(one, counted(agumon, 1))).toBe(one);
    expect(changeCollection(one, counted(agumon, 0))).toEqual(none);
    const special = changeCollection(one, counted(agumon, 'SP'));
    expect(special.scans.at(-1)!.card.stars).toBe('SP');
  });

  test('are ignored if the card was already removed', () => {
    const stack = run(...scanned);
    expect(changeCollection(stack, counted(patamon, 1))).toBe(stack);
    expect(changeCollection(empty, counted(patamon, 1))).toBe(empty);
  });
});
