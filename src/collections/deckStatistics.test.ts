import type { CardDetails } from '../cards/types';
import { createCollection } from './collection';
import { readStatistics } from './deckStatistics';

const base: CardDetails = {
  type: 'Digimon',
  colors: ['Red'],
  traits: [],
  effects: {},
  keywords: [],
};
const known: Record<string, CardDetails> = {
  egg: { ...base, type: 'Digi-Egg', colors: ['White'], level: 2 },
  rookie: { ...base, level: 3, playCost: 3 },
  ultimate: { ...base, colors: ['Purple', 'Red'], level: 5, playCost: 6 },
  noLevel: { ...base, playCost: 6 },
  tamer: { ...base, type: 'Tamer', playCost: 4 },
  option: { ...base, type: 'Option', colors: ['Blue'], playCost: 3 },
  dual: { ...base, type: 'Dual', level: 6 },
};
const read = (...numbers: string[]) =>
  readStatistics(
    createCollection(
      'deck',
      'Deck',
      numbers.map((number) => ({ number, name: number })),
      true,
    ),
    (number) => known[number],
  );

test('counts every copy by type, level, color and cost, without the Digi-Eggs', () => {
  expect(read('egg', 'ultimate', 'rookie', 'option', 'rookie', 'tamer', 'egg')).toEqual({
    cardCount: 5,
    unknownCount: 0,
    types: [
      { value: 'Digimon', count: 3 },
      { value: 'Tamer', count: 1 },
      { value: 'Option', count: 1 },
    ],
    levels: [
      { value: 3, count: 2 },
      { value: 4, count: 0 },
      { value: 5, count: 1 },
    ],
    // The one with two colors counts for both.
    colors: [
      { value: 'Red', count: 4 },
      { value: 'Blue', count: 1 },
      { value: 'Purple', count: 1 },
    ],
    costs: [
      { value: 3, count: 3 },
      { value: 4, count: 1 },
      { value: 5, count: 0 },
      { value: 6, count: 1 },
    ],
  });
});

test('counts dual cards on their own, and their level like that of a Digimon', () => {
  const { types, levels } = read('dual', 'option');
  expect(types).toEqual([
    { value: 'Digimon', count: 0 },
    { value: 'Tamer', count: 0 },
    { value: 'Option', count: 1 },
    { value: 'Dual', count: 1 },
  ]);
  expect(levels).toEqual([{ value: 6, count: 1 }]);
});

test('lists Digimon without a level and cards without a cost last', () => {
  const { levels, costs } = read('noLevel', 'rookie', 'dual');
  expect(levels.at(-1)).toEqual({ value: null, count: 1 });
  expect(costs.at(-1)).toEqual({ value: null, count: 1 });
});

test('counts cards without details separately', () => {
  expect(read('new', 'egg')).toMatchObject({
    cardCount: 0,
    unknownCount: 1,
    levels: [],
    colors: [],
    costs: [],
  });
});
