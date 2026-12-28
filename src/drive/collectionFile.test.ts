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
