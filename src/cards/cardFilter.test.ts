import {
  addCondition,
  matchesFilter,
  removeCondition,
  type Comparison,
  type Condition,
} from './cardFilter';
import type { CardDetails } from './types';

const card = { number: 'BT1-010', name: 'Agumon' };
const details: CardDetails = {
  type: 'Digimon',
  colors: ['Red', 'Blue'],
  dp: 2000,
  traits: ['Holy Beast'],
  effects: { main: '＜Blocker＞\nGain 1 memory.' },
  alternateDigivolutions: [{ cost: 0, text: '[Digivolve] [Koromon]: Cost 0' }],
  keywords: ['Blocker'],
};
const matches = (condition: Condition, changes: Partial<CardDetails> = {}) =>
  matchesFilter([[condition]], card, { ...details, ...changes });

const red: Condition = { field: 'color', value: 'Red' };
const blue: Condition = { field: 'color', value: 'Blue' };
const green: Condition = { field: 'color', value: 'Green' };

test('combines conditions in a group with AND, and groups with OR', () => {
  expect(matchesFilter([], card, details)).toBe(true);
  expect(matchesFilter([[red, blue]], card, details)).toBe(true);
  expect(matchesFilter([[red, green]], card, details)).toBe(false);
  expect(matchesFilter([[green], [red]], card, details)).toBe(true);
  expect(matchesFilter([[red, green], [green]], card, details)).toBe(false);
});

test('negates conditions with NOT, within AND and OR', () => {
  const not = (condition: Condition): Condition => ({ ...condition, isNegated: true });
  expect(matches(not(blue))).toBe(false);
  expect(matches(not(green))).toBe(true);
  expect(matchesFilter([[red, not({ field: 'trait', value: 'Beast' })]], card, details)).toBe(true);
  expect(matchesFilter([[red, not(blue)]], card, details)).toBe(false);
  expect(matchesFilter([[red, not(blue)], [not(green)]], card, details)).toBe(true);
  // A card without DP has no DP of at least 1000.
  const strong: Condition = { field: 'dp', comparison: 'at least', value: 1000 };
  expect(matches(not(strong), { dp: undefined })).toBe(true);
});

test('adds and removes conditions, without leaving empty groups', () => {
  expect(addCondition([], 0, red)).toEqual([[red]]);
  expect(addCondition([[red], [green]], 0, blue)).toEqual([[red, blue], [green]]);
  expect(addCondition([[red]], 1, blue)).toEqual([[red], [blue]]);
  expect(removeCondition([[red, blue], [green]], 0, 0)).toEqual([[blue], [green]]);
  expect(removeCondition([[red], [green]], 0, 0)).toEqual([[green]]);
});

test('finds part of the name', () => {
  expect(matches({ field: 'name', value: 'GUM' })).toBe(true);
  expect(matches({ field: 'name', value: 'Gabu' })).toBe(false);
});

test("finds part of TCGplayer's name", () => {
  const examon = { number: 'BT20-045', name: 'Examon' };
  expect(matchesFilter([[{ field: 'name', value: 'examon ace' }]], examon)).toBe(true);
});

test('compares whole traits and keywords', () => {
  expect(matches({ field: 'trait', value: 'Holy Beast' })).toBe(true);
  expect(matches({ field: 'trait', value: 'Beast' })).toBe(false);
  expect(matches({ field: 'keyword', value: 'Blocker' })).toBe(true);
  expect(matches({ field: 'keyword', value: 'Rush' })).toBe(false);
});

test('tells keywords that a card has from those it gives', () => {
  const blocker: Condition = { field: 'native', value: 'Blocker' };
  expect(matches(blocker)).toBe(true);
  expect(matches({ field: 'native', value: 'Rush' })).toBe(false);
  const effects = { main: '[Your Turn] Your Digimon gain ＜Blocker＞.' };
  expect(matches(blocker, { effects })).toBe(false);
  expect(matches({ ...blocker, isNegated: true }, { effects })).toBe(true);
  expect(matches({ field: 'keyword', value: 'Blocker' }, { effects })).toBe(true);
});

test('finds part of a trait', () => {
  const beast: Condition = { field: 'trait', value: 'beast', isPartial: true };
  const notSeaBeast: Condition = { field: 'trait', value: 'Sea Beast', isNegated: true };
  const find = (...traits: string[]) =>
    matchesFilter([[beast, notSeaBeast]], card, { ...details, traits });
  expect(find('Beast')).toBe(true);
  expect(find('Beastkin')).toBe(true);
  expect(find('Sea Beast')).toBe(false);
  expect(find('Reptile')).toBe(false);
});

test('finds text in effects and alternate digivolutions', () => {
  expect(matches({ field: 'text', value: '<blocker> gain' })).toBe(true);
  expect(matches({ field: 'text', value: 'koromon' })).toBe(true);
  expect(matches({ field: 'text', value: 'koromon' }, { alternateDigivolutions: undefined })).toBe(
    false,
  );
});

test('compares DP, which not every card has', () => {
  const dp = (comparison: 'exactly' | 'at least' | 'at most', value: number) =>
    matches({ field: 'dp', comparison, value });
  expect([dp('exactly', 2000), dp('at least', 2000), dp('at most', 2000)]).toEqual([
    true,
    true,
    true,
  ]);
  expect([dp('exactly', 3000), dp('at least', 3000), dp('at most', 1000)]).toEqual([
    false,
    false,
    false,
  ]);
  expect(matches({ field: 'dp', comparison: 'at most', value: 0 }, { dp: undefined })).toBe(false);
});

test('compares the level, which not every card has', () => {
  const find = (level?: number) => matches({ field: 'level', value: 6 }, { level });
  expect([5, 6, 7, undefined].map(find)).toEqual([false, true, false, false]);
});

test('compares the cost, which can be 0 or missing', () => {
  const find = (comparison: Comparison, value: number, playCost?: number) =>
    matches({ field: 'cost', comparison, value }, { playCost });
  expect([4, 5, 6].map((cost) => find('exactly', 5, cost))).toEqual([false, true, false]);
  expect([4, 5, 6].map((cost) => find('at least', 5, cost))).toEqual([false, true, true]);
  expect([4, 5, 6].map((cost) => find('at most', 5, cost))).toEqual([true, true, false]);
  expect(find('exactly', 0, 0)).toBe(true);
  expect(find('at most', 5, undefined)).toBe(false);
});

test('counts dual cards as both of their types', () => {
  expect(matches({ field: 'type', value: 'Digimon' })).toBe(true);
  expect(matches({ field: 'type', value: 'Dual' })).toBe(false);
  expect(matches({ field: 'type', value: 'Digimon' }, { type: 'Dual' })).toBe(true);
  expect(matches({ field: 'type', value: 'Option' }, { type: 'Dual' })).toBe(true);
  expect(matches({ field: 'type', value: 'Tamer' }, { type: 'Dual' })).toBe(false);
});

test('compares whole sets, also for cards without details', () => {
  const isInSet = (value: string, number: string) =>
    matchesFilter([[{ field: 'set', value }]], { ...card, number });
  expect(isInSet('BT1', 'BT1-010')).toBe(true);
  expect(isInSet('BT1', 'BT10-010')).toBe(false);
  expect(isInSet('BT10', 'BT1-010')).toBe(false);
});

test('finds cards without details only by what is known', () => {
  expect(matchesFilter([[{ field: 'name', value: 'agu' }]], card)).toBe(true);
  expect(matchesFilter([[red]], card)).toBe(false);
  expect(matchesFilter([[{ ...red, isNegated: true }]], card)).toBe(false);
  expect(matchesFilter([[{ field: 'name', value: 'gabu', isNegated: true }]], card)).toBe(true);
});
