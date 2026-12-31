import type { Card } from '../cards/types';
import { changeCollection, createCollection } from './collection';
import { countArts, findPlaces, searchCollections } from './searchCollections';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const otherAgumon = { number: 'ST1-03', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };

const collectionOf = (name: string, ...cards: Card[]) =>
  cards.reduce(
    (collection, card) => changeCollection(collection, { type: 'scanned', card }),
    createCollection(name, name),
  );
const collections = [
  collectionOf('Box 1', otherAgumon, agumon, gabumon, agumon),
  collectionOf('Box 2', agumon),
  collectionOf('Empty'),
];
const search = (query: string) =>
  searchCollections(collections, query).map(({ card, places }) => [
    card.number,
    places.map(({ collection, count }) => `${collection.name}: ${count}`),
  ]);

test('finds cards by name, with a count for each collection', () => {
  expect(search(' agu')).toEqual([
    ['BT1-010', ['Box 1: 2', 'Box 2: 1']],
    ['ST1-03', ['Box 1: 1']],
  ]);
});

test('sorts different cards by name', () => {
  expect(search('mon').map(([number]) => number)).toEqual(['BT1-010', 'ST1-03', 'BT1-029']);
});

test("finds and sorts cards by TCGplayer's names, but also finds their own", () => {
  const examon = { number: 'BT20-045', name: 'Examon' };
  const others = [examon, { number: 'BT23-047', name: 'Examon' }];
  const find = (query: string) =>
    searchCollections([collectionOf('Box', ...others)], query).map(({ card }) => card.number);
  expect(find('examon')).toEqual(['BT23-047', 'BT20-045']);
  expect(find('Examon ACE')).toEqual(['BT20-045']);
  const tyrannomon = { number: 'BT22-070', name: 'DarkTyrannomon (X Antibody)' };
  expect(searchCollections([collectionOf('Box', tyrannomon)], 'darkty')).toHaveLength(1);
});

test.each(['BT1-029', 'bt1 029', 'bt1029', '029'])('finds a card by number: %s', (query) => {
  expect(search(query)).toEqual([['BT1-029', ['Box 1: 1']]]);
});

test.each(['', '  ', '-', 'patamon'])('finds nothing for "%s"', (query) => {
  expect(search(query)).toEqual([]);
});

test('counts the copies of each art of a card', () => {
  const box = collectionOf('Box', { ...agumon, stars: 1 }, agumon, gabumon, { ...agumon, art: 1 });
  expect(countArts(box, agumon.number)).toEqual([
    { art: 0, count: 1 },
    { art: 1, count: 2 },
  ]);
});

test('finds the places of one card in any art', () => {
  const box3 = collectionOf('Box 3', { ...agumon, art: 1 }, gabumon, agumon);
  const places = findPlaces([...collections, box3], agumon.number);
  expect(places.map(({ collection, count }) => [collection.name, count])).toEqual([
    ['Box 1', 2],
    ['Box 2', 1],
    ['Box 3', 2],
  ]);
  expect(findPlaces(collections, 'BT1-048')).toEqual([]);
});
