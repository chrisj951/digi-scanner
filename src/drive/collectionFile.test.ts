import { changeCollection, createCollection } from '../collections/collection';
import { readCollectionFile, writeCollectionFile } from './collectionFile';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };
const box = [agumon, gabumon, agumon].reduce(
  (collection, card) => changeCollection(collection, { type: 'scanned', card }),
  createCollection('box', 'Box 1'),
);
const file = JSON.parse(writeCollectionFile(box));

test('reads back what was written, in the same order', () => {
  expect(readCollectionFile(writeCollectionFile(box))).toEqual(box);
  const empty = createCollection('empty', 'Empty');
  expect(readCollectionFile(writeCollectionFile(empty))).toEqual(empty);
});

test('writes equal collections the same way', () => {
  const reordered = changeCollection(createCollection('box', 'Box 1'), {
    type: 'scanned',
    card: { name: 'Agumon', number: 'BT1-010' },
  });
  const loaded = readCollectionFile(writeCollectionFile(reordered));
  expect(writeCollectionFile(loaded)).toBe(writeCollectionFile(reordered));
});

test('keeps decks apart, without changing the files of other collections', () => {
  const deck = { ...box, isDeck: true };
  expect(readCollectionFile(writeCollectionFile(deck))).toEqual(deck);
  expect(writeCollectionFile({ ...box, isDeck: false })).toBe(writeCollectionFile(box));
  expect(file).not.toHaveProperty('isDeck');
});

test('keeps how each card got into a deck, where it is from, and whether it is missing', () => {
  const plans = [
    { plannedAt: 5, takenFromId: 'box' },
    { plannedAt: 0 },
    { plannedAt: -1, isMissing: true as const },
    { plannedAt: 1, heldArt: 0 },
    // Not the card for the missing copy, which stays.
    {},
  ];
  const cards = plans.map(() => agumon);
  const empty = createCollection('deck', 'Deck', cards, true);
  const scans = empty.scans.map((scan, index) => ({ ...scan, ...plans[index] }));
  const deck = { ...empty, scans };
  const written = JSON.parse(writeCollectionFile(deck));
  expect(written.cards).toEqual(plans.map((plan) => ({ ...agumon, ...plan })));
  expect(readCollectionFile(JSON.stringify(written))).toEqual(deck);
  const edited = { ...written, cards: [{ ...agumon, plannedAt: 'now', takenFromId: 5 }] };
  expect(readCollectionFile(JSON.stringify(edited)).scans).toEqual([{ id: 1, card: agumon }]);
});

test('keeps the color of a deck box, without changing the files of other collections', () => {
  const colored = changeCollection(box, { type: 'deckColorPicked', color: 'red' });
  expect(readCollectionFile(writeCollectionFile(colored))).toEqual(colored);
  expect(file).not.toHaveProperty('deckColor');
  const edited = JSON.stringify({ ...file, deckColor: 'toString' });
  expect(readCollectionFile(edited)).toEqual(box);
});

test('keeps the stars of alternate arts, without changing the files of other collections', () => {
  for (const stars of [1, 'SP'] as const) {
    const alternate = changeCollection(box, { type: 'starsCounted', card: agumon, stars });
    expect(readCollectionFile(writeCollectionFile(alternate))).toEqual(alternate);
  }
  expect(Object.keys(file.cards[0])).toEqual(['number', 'name']);

  const edited = { ...file, cards: [{ ...agumon, stars: 'many' }] };
  expect(readCollectionFile(JSON.stringify(edited)).scans[0].card).toEqual(agumon);
});

test('keeps the arts that were picked by hand', () => {
  const swapped = changeCollection(box, { type: 'artSwapped', scanIds: [1], art: 4 });
  expect(readCollectionFile(writeCollectionFile(swapped))).toEqual(swapped);
  const normal = createCollection('box', 'Box', [{ ...agumon, stars: 1, art: 0 }]);
  expect(readCollectionFile(writeCollectionFile(normal))).toEqual(normal);
  const edited = { ...file, cards: [{ ...agumon, art: -1 }] };
  expect(readCollectionFile(JSON.stringify(edited)).scans[0].card).toEqual(agumon);
});

test('keeps the picked picture, without changing the files of other collections', () => {
  const picked = changeCollection(box, { type: 'primaryPicked', scanId: 2 });
  expect(readCollectionFile(writeCollectionFile(picked))).toEqual(picked);
  expect(file).not.toHaveProperty('primaryPosition');

  // Scans get new ids when they are loaded.
  const shorter = changeCollection(picked, { type: 'removed', scanId: 1 });
  expect(readCollectionFile(writeCollectionFile(shorter)).primaryScanId).toBe(1);
  const removed = changeCollection(shorter, { type: 'removed', scanId: 2 });
  expect(JSON.parse(writeCollectionFile(removed))).not.toHaveProperty('primaryPosition');
  for (const primaryPosition of [0, 4, 1.5, 'first', null]) {
    expect(readCollectionFile(JSON.stringify({ ...file, primaryPosition }))).toEqual(box);
  }
});

test('keeps different arts of the same card apart in a deck', () => {
  const arts = [{ ...agumon, art: 2 }, agumon, { ...agumon, stars: 1 }, { ...agumon, art: 3 }];
  const deck = createCollection('deck', 'Deck', arts, true);
  const loaded = readCollectionFile(writeCollectionFile(deck));
  expect(loaded).toEqual(deck);
  expect(loaded.scans.map(({ card }) => card)).toEqual(arts);
});

test('can still scan after cards were removed before saving', () => {
  const saved = writeCollectionFile(changeCollection(box, { type: 'removed', scanId: 1 }));
  const { scans } = changeCollection(readCollectionFile(saved), { type: 'scanned', card: agumon });
  expect(scans.map(({ card }) => card.name)).toEqual(['Gabumon', 'Agumon', 'Agumon']);
  expect(new Set(scans.map(({ id }) => id)).size).toBe(3);
});

test.each([
  null,
  { ...file, version: 2 },
  { ...file, id: '' },
  { ...file, name: 5 },
  { ...file, cards: 'none' },
  { ...file, cards: [null] },
  { ...file, cards: [{ number: 'BT1-010' }] },
])('rejects a file that is not a collection: %j', (content) => {
  expect(() => readCollectionFile(JSON.stringify(content))).toThrow('not a collection');
});
