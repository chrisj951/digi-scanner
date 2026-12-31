import { createCollection } from './collection';
import { sortCollections } from './sortCollections';

const sort = (...names: string[]) =>
  sortCollections(names.map((name) => createCollection(name, name))).map(({ name }) => name);

test('sorts by name, whatever the case', () => {
  expect(sort('Red deck', 'box', 'Trades', 'Binder')).toEqual([
    'Binder',
    'box',
    'Red deck',
    'Trades',
  ]);
});

test('sorts numbers by their value', () => {
  expect(sort('Box 10', 'Box 2', 'box 3', 'Box 1')).toEqual(['Box 1', 'Box 2', 'box 3', 'Box 10']);
  expect(sort('10 rares', '9 rares')).toEqual(['9 rares', '10 rares']);
});

test('compares every number and what follows it', () => {
  expect(sort('Box 2 row 10', 'Box 10 row 1', 'Box 2 row 9', 'Box 2', 'Box')).toEqual([
    'Box',
    'Box 2',
    'Box 2 row 9',
    'Box 2 row 10',
    'Box 10 row 1',
  ]);
});

test('puts a name before the same one with a number', () => {
  expect(sort('Box2', 'Box')).toEqual(['Box', 'Box2']);
});

test('does not change the given list', () => {
  const collections = [createCollection('b', 'B'), createCollection('a', 'A')];
  sortCollections(collections);
  expect(collections.map(({ name }) => name)).toEqual(['B', 'A']);
});
