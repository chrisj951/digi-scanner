import type { CardColor, CardDetails } from '../cards/types';
import { createCollection } from './collection';
import { DECK_COLORS, findDeckColor, isDeckColor, nameDeckColor } from './deckColors';

const detailsOf = (type: CardDetails['type'], ...colors: CardColor[]): CardDetails => ({
  type,
  colors,
  traits: [],
  effects: {},
  keywords: [],
});
const known: Record<string, CardDetails> = {
  egg: detailsOf('Digi-Egg', 'Green'),
  red: detailsOf('Digimon', 'Red'),
  blue: detailsOf('Tamer', 'Blue'),
  purpleRed: detailsOf('Digimon', 'Purple', 'Red'),
};
const find = (...numbers: string[]) =>
  findDeckColor(
    createCollection(
      'deck',
      'Deck',
      numbers.map((number) => ({ number, name: number })),
      true,
    ),
    (number) => known[number],
  );

test.each([
  ['the most used one', ['blue', 'red', 'blue'], 'blue'],
  ['counted for each color of a card', ['purpleRed', 'red', 'blue'], 'red'],
  ['two that are equally common', ['purpleRed', 'purpleRed'], 'red-purple'],
  ['found without the Digi-Eggs', ['egg', 'egg', 'red'], 'red'],
  ['gray if the cards are unknown', ['unknown'], 'gray'],
  ['gray without cards', [], 'gray'],
])('the color of a deck box is %s', (_, numbers, color) => {
  expect(find(...numbers)).toBe(color);
});

test('a picked color is used instead', () => {
  const deck = { ...createCollection('deck', 'Deck'), deckColor: 'pink' as const };
  expect(findDeckColor(deck, () => known.red)).toBe('pink');
});

test('there is a box for each pair of card colors', () => {
  expect(DECK_COLORS.filter((color) => color.includes('-'))).toHaveLength(21);
  expect(isDeckColor('red-blue')).toBe(true);
  expect(isDeckColor('blue-red')).toBe(false);
  expect(nameDeckColor('red-blue')).toBe('red and blue');
});
