import type { Card, CardDetails, CardType } from '../cards/types';
import { createCollection } from './collection';
import { breaksRules, findBrokenRule, isValidDeck, readDeck } from './deck';

// Not the real list, which changes.
jest.mock('./restrictions.json', () => ({
  effective: '2026-01-01',
  limits: { 0: { 'BT3-001': 'Banned' }, 1: { 'BT3-002': 'Restricted', 'BT3-003': 'Both' } },
  bannedPairs: [{ a: { 'BT4-001': 'A' }, b: { 'BT4-002': 'B', 'BT4-003': 'C' } }],
}));

const cardOf = (number: string): Card => ({ number, name: number });
const egg = cardOf('BT1-001');
const agumon = cardOf('BT1-010');
const gabumon = cardOf('BT1-029');
const unknown = cardOf('BT99-001');

const detailsOf = (type: CardType): CardDetails => ({
  type,
  colors: ['Red'],
  traits: [],
  effects: {},
  keywords: [],
});
/** Set 1 has Digi-Eggs up to number 9, and set 99 is not in the card list. */
const findDetails = (number: string) => {
  if (number.startsWith('BT99')) return undefined;
  const details = detailsOf(/^BT1-00/.test(number) ? 'Digi-Egg' : 'Digimon');
  return { ...details, effects: { main: texts[number] } };
};
const fifty =
  "(Rule) You can include up to 50 copies of cards with this card's card number in your deck";
const texts: Record<string, string> = {
  'BT3-003': fifty,
  'BT3-004': `[On Play] Draw 1.\n${fifty}`,
  'RB1-004': '(Rule) A deck may not have more than 4 total copies of this and [P-009]',
};

const copies = (card: Card, count: number) => Array<Card>(count).fill(card);
/** That many cards of the main deck, in sets of four, without any card named above. */
const filler = (count: number) =>
  Array.from({ length: count }, (_, i) => cardOf(`BT2-${100 + Math.floor(i / 4)}`));
const deckOf = (...cards: Card[]) => createCollection('deck', 'Deck', cards, true);
const read = (...cards: Card[]) => readDeck(deckOf(...cards), findDetails);

test('lists each card once with its count, sorted', () => {
  expect(read(unknown, gabumon, agumon, egg, gabumon)).toMatchObject({
    entries: [
      { card: egg, count: 1, scanIds: [4], problem: null },
      { card: agumon, count: 1, scanIds: [3], problem: null },
      { card: gabumon, count: 2, scanIds: [2, 5], problem: null },
      { card: unknown, count: 1, scanIds: [1], problem: null },
    ],
    mainCount: 4,
    digiEggCount: 1,
    unknownCount: 1,
  });
});

test('lists each art separately, but counts them together for the rules', () => {
  const picked = { ...agumon, art: 2 };
  const starred = { ...agumon, stars: 1 };
  // The same art as the one with a star.
  const first = { ...agumon, art: 1 };
  const four = read(picked, starred, agumon, first);
  expect(four.entries).toEqual([
    { card: agumon, count: 1, scanIds: [3], problem: null },
    { card: starred, count: 2, scanIds: [2, 4], problem: null },
    { card: picked, count: 1, scanIds: [1], problem: null },
  ]);
  const five = read(picked, starred, agumon, first, picked);
  expect(five.entries.map(({ problem }) => problem)).toEqual(
    Array(3).fill('At most 4 copies allowed'),
  );
});

test('needs 50 cards, up to 5 Digi-Eggs, and at most 4 copies', () => {
  const egg2 = cardOf('BT1-002');
  expect(isValidDeck(read(...filler(50)))).toBe(true);
  expect(isValidDeck(read(...filler(50), ...copies(egg, 4), egg2))).toBe(true);
  expect(isValidDeck(read(...filler(50), ...copies(egg, 4), egg2, egg2))).toBe(false);
  expect(isValidDeck(read(...filler(49)))).toBe(false);
  expect(isValidDeck(read(...filler(49), egg))).toBe(false);
  expect(isValidDeck(read(...filler(50), agumon))).toBe(false);
  expect(isValidDeck(read(...filler(45), ...copies(agumon, 5)))).toBe(false);
});

test('breaks the rules with too many cards, but not with too few', () => {
  expect(breaksRules(read())).toBe(false);
  expect(breaksRules(read(...filler(50), ...copies(egg, 4)))).toBe(false);
  expect(breaksRules(read(...filler(51)))).toBe(true);
  expect(breaksRules(read(...copies(egg, 4), cardOf('BT1-002'), cardOf('BT1-002')))).toBe(true);
  expect(breaksRules(read(...copies(agumon, 5)))).toBe(true);
});

describe('limits of a card', () => {
  const problemsOf = (...cards: Card[]) => read(...cards).entries.map(({ problem }) => problem);

  test('come from the official list', () => {
    expect(problemsOf(cardOf('BT3-001'))).toEqual(['Banned']);
    expect(problemsOf(cardOf('BT3-002'))).toEqual([null]);
    expect(problemsOf(...copies(cardOf('BT3-002'), 2))).toEqual(['At most 1 copy allowed']);
    expect(isValidDeck(read(...filler(49), cardOf('BT3-001')))).toBe(false);
  });

  test('can be higher if the card says so, unless it is restricted', () => {
    expect(problemsOf(...copies(cardOf('BT3-004'), 50))).toEqual([null]);
    expect(isValidDeck(read(...copies(cardOf('BT3-004'), 50)))).toBe(true);
    expect(problemsOf(...copies(cardOf('BT3-003'), 2))).toEqual(['At most 1 copy allowed']);
  });

  test('can be shared, whichever of the cards says so', () => {
    const original = cardOf('P-009');
    const reprint = cardOf('RB1-004');
    expect(problemsOf(...copies(original, 2), ...copies(reprint, 2))).toEqual([null, null]);
    expect(problemsOf(...copies(original, 3), ...copies(reprint, 2), agumon)).toEqual([
      null,
      'At most 4 copies allowed together with RB1-004 (RB1-004)',
      'At most 4 copies allowed together with P-009 (P-009)',
    ]);
  });

  test('forbid the cards of a banned pair together, but not alone', () => {
    const [a, b, c] = ['BT4-001', 'BT4-002', 'BT4-003'].map(cardOf);
    expect(problemsOf(...copies(a, 4))).toEqual([null]);
    expect(problemsOf(b, c)).toEqual([null, null]);
    expect(problemsOf(a, b, c)).toEqual([
      'Not allowed together with BT4-002 (BT4-002), BT4-003 (BT4-003)',
      'Not allowed together with BT4-001 (BT4-001)',
      'Not allowed together with BT4-001 (BT4-001)',
    ]);
  });
});

test('says which rule a card breaks, also before it is added', () => {
  const find = (cards: Card[], card: Card, added?: number) =>
    findBrokenRule(deckOf(...cards), card, findDetails, added);
  const four = copies(agumon, 4);
  const eggs = [...copies(egg, 4), cardOf('BT1-002')];
  expect(find(four, agumon)).toBeNull();
  expect(find(four, { ...agumon, art: 1 }, 1)).toBe('At most 4 copies allowed');
  expect(find([...four, agumon], agumon)).toBe('At most 4 copies allowed');
  expect(find([...four, agumon], gabumon, 1)).toBeNull();
  expect(find(filler(51), agumon)).toBeNull();
  expect(find(filler(49), agumon, 1)).toBeNull();
  expect(find(filler(49), agumon, 2)).toBe('51 of 50 cards');
  expect(find([...filler(50), ...eggs], egg)).toBeNull();
  expect(find(eggs, cardOf('BT1-002'), 1)).toBe('6 Digi-Eggs of at most 5');
});
