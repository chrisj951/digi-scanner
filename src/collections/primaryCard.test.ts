import type { Card, CardDetails, CardType } from '../cards/types';
import { changeCollection, createCollection } from './collection';
import { findPrimaryCard } from './primaryCard';

const detailsOf = (type: CardType, level?: number): CardDetails => ({
  type,
  level,
  colors: ['Red'],
  traits: [],
  effects: {},
  keywords: [],
});
const details: Record<string, CardDetails> = {
  egg: detailsOf('Digi-Egg', 2),
  option: detailsOf('Option'),
  noLevel: detailsOf('Digimon'),
  rookie: detailsOf('Digimon', 3),
  mega: detailsOf('Digimon', 6),
  otherMega: detailsOf('Digimon', 6),
  dual: detailsOf('Dual', 7),
};
const three = (number: string) => Array<string>(3).fill(number);
const cardOf = (number: string): Card => ({ number, name: number });
const collectionOf = (isDeck: boolean, ...numbers: string[]) =>
  createCollection('id', 'Name', numbers.map(cardOf), isDeck);
const find = (collection: ReturnType<typeof collectionOf>) =>
  findPrimaryCard(collection, (number) => details[number])?.number;

test('is the first card of a collection', () => {
  expect(find(collectionOf(false, 'rookie', 'mega'))).toBe('rookie');
  expect(find(collectionOf(false))).toBeUndefined();
});

test.each([
  ['the highest level if none has three copies', ['rookie', 'rookie', 'mega'], 'mega'],
  [
    'three copies before a higher level',
    ['dual', 'dual', ...three('mega'), ...three('rookie'), 'rookie'],
    'mega',
  ],
  ['three copies, even some levels lower', ['dual', 'mega', ...three('rookie')], 'rookie'],
  ['the highest level with three copies', [...three('mega'), 'mega', ...three('dual')], 'dual'],
  ['the most copies on that level', ['mega', 'otherMega', 'otherMega'], 'otherMega'],
  ['the first of equal ones', ['otherMega', 'mega'], 'otherMega'],
  ['dual cards too', ['mega', 'dual'], 'dual'],
  ['a Digimon without a level before other cards', ['egg', 'option', 'noLevel'], 'noLevel'],
  ['the first card without any Digimon', ['option', 'egg'], 'option'],
  ['the first card without details', ['unknown', 'other'], 'unknown'],
])('is the Digimon of a deck with %s', (_, numbers, expected) => {
  expect(find(collectionOf(true, ...numbers))).toBe(expected);
});

test('counts copies with different arts together', () => {
  const mega = cardOf('mega');
  const cards = [cardOf('otherMega'), cardOf('otherMega'), mega, { ...mega, art: 1 }, mega];
  const deck = createCollection('deck', 'Deck', cards, true);
  expect(findPrimaryCard(deck, (number) => details[number])).toBe(mega);
});

test.each([false, true])('is the picked card until that is removed (deck: %s)', (isDeck) => {
  const picked = changeCollection(collectionOf(isDeck, 'mega', 'rookie'), {
    type: 'primaryPicked',
    scanId: 2,
  });
  expect(find(picked)).toBe('rookie');
  expect(find(changeCollection(picked, { type: 'converted', isDeck: !isDeck }))).toBe('rookie');
  expect(find(changeCollection(picked, { type: 'removed', scanId: 2 }))).toBe('mega');
});

test('keeps showing the picked card when its art is swapped', () => {
  const picked = changeCollection(collectionOf(false, 'mega', 'rookie'), {
    type: 'primaryPicked',
    scanId: 2,
  });
  const swapped = changeCollection(picked, { type: 'artSwapped', scanIds: [2], art: 1 });
  expect(findPrimaryCard(swapped, () => undefined)).toEqual({ ...cardOf('rookie'), art: 1 });
});
