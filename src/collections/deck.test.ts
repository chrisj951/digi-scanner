import type { Card, CardDetails, CardType } from '../cards/types';
import { changeCollection, createCollection, type CollectionChange } from './collection';
import { applyDeckRules, findRefusal, isValidDeck, readDeck, type Refusal } from './deck';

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
  expect(findRefusal(four, { ...agumon, art: 3 }, findDetails)).toMatch('4 copies');
  const five = read(picked, starred, agumon, first, picked);
  expect(five.entries.map(({ problem }) => problem)).toEqual(
    Array(3).fill('At most 4 copies allowed'),
  );
  const restricted = cardOf('BT3-002');
  expect(findRefusal(read(restricted), { ...restricted, art: 1 }, findDetails)).toMatch('1 copy');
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
    const shared = /together with/;
    expect(findRefusal(read(...copies(original, 4)), reprint, findDetails)).toMatch(shared);
    const mixed = read(original, ...copies(reprint, 3));
    expect(findRefusal(mixed, original, findDetails)).toMatch(shared);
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
    expect(findRefusal(read(c), a, findDetails)).toBe(
      'Not allowed together with BT4-003 (BT4-003)',
    );
  });
});

test('says why a card can not be added', () => {
  const egg2 = cardOf('BT1-002');
  expect(findRefusal(read(...copies(agumon, 3)), agumon, findDetails)).toBeNull();
  expect(findRefusal(read(...copies(agumon, 4)), agumon, findDetails)).toMatch('4 copies');
  expect(findRefusal(read(...filler(49)), agumon, findDetails)).toBeNull();
  expect(findRefusal(read(...filler(50)), agumon, findDetails)).toMatch('50 cards');
  expect(findRefusal(read(...filler(50), ...copies(egg, 4)), egg2, findDetails)).toBeNull();
  expect(findRefusal(read(...copies(egg, 4), egg2), egg2, findDetails)).toMatch('5 Digi-Eggs');
});

test('says why several copies can not be added at once', () => {
  expect(findRefusal(read(agumon), agumon, findDetails, 3)).toBeNull();
  expect(findRefusal(read(agumon), agumon, findDetails, 4)).toMatch('4 copies');
  expect(findRefusal(read(...filler(48)), agumon, findDetails, 2)).toBeNull();
  expect(findRefusal(read(...filler(48)), agumon, findDetails, 3)).toMatch('48 cards');
  const egg2 = cardOf('BT1-002');
  expect(findRefusal(read(...copies(egg, 3)), egg2, findDetails, 2)).toBeNull();
  expect(findRefusal(read(...copies(egg, 3)), egg2, findDetails, 3)).toMatch('3 Digi-Eggs');
});

describe('changing a deck', () => {
  /** Applies changes the way screens do, and returns the cards and the last refusal. */
  function apply(cards: Card[], ...changes: CollectionChange[]) {
    let deck = deckOf(...cards);
    let refusal: Refusal | null = null;
    for (const requested of changes) {
      const result = applyDeckRules(deck, requested, refusal, findDetails);
      if (result.change) deck = changeCollection(deck, result.change);
      refusal = result.refusal;
    }
    return { numbers: deck.scans.map(({ card }) => card.number), refused: refusal?.card.number };
  }
  const numbersOf = (...cards: Card[]) => cards.map(({ number }) => number);
  const scanned = (card: Card) => ({ type: 'scanned', card }) as const;
  const corrected = (from: Card, to: Card) => ({ type: 'corrected', from, to }) as const;
  const four = copies(agumon, 4);

  test('adds cards only while the rules allow it', () => {
    const fifth = apply(four, scanned(agumon));
    expect(fifth).toEqual({ numbers: numbersOf(...four), refused: 'BT1-010' });
    expect(apply(four, { type: 'copyAdded' })).toEqual(fifth);
    expect(apply(four, scanned(agumon), scanned(gabumon))).toEqual({
      numbers: numbersOf(...four, gabumon),
      refused: undefined,
    });
    expect(apply([agumon], { type: 'copyAdded' }).numbers).toHaveLength(2);
    expect(apply([], { type: 'copyAdded' }).numbers).toEqual([]);
  });

  test('allows other changes to a deck that already breaks the rules', () => {
    const five = copies(agumon, 5);
    expect(apply(five, { type: 'removed', scanId: 5 }).numbers).toHaveLength(4);
    expect(apply(five, scanned(gabumon)).numbers).toHaveLength(6);
  });

  test('replaces a misread card, also in a full deck', () => {
    expect(apply([...filler(49), gabumon], corrected(gabumon, agumon))).toEqual({
      numbers: numbersOf(...filler(49), agumon),
      refused: undefined,
    });
  });

  test('adds the right card if the misread one was refused, and keeps the others', () => {
    expect(apply(four, scanned(agumon), corrected(agumon, gabumon))).toEqual({
      numbers: numbersOf(...four, gabumon),
      refused: undefined,
    });
  });

  test('removes a misread card even if the right one is refused', () => {
    expect(apply([...four, gabumon], corrected(gabumon, agumon))).toEqual({
      numbers: numbersOf(...four),
      refused: 'BT1-010',
    });
  });

  test.each<CollectionChange>([
    { type: 'starsCounted', card: agumon, stars: 1 },
    { type: 'artRecognized', card: agumon, arts: [1] },
  ])('applies $type to a card that was added, but not if it was refused', (found) => {
    expect(applyDeckRules(deckOf(agumon), found, null, findDetails)).toEqual({
      change: found,
      refusal: null,
    });
    const refusal = { card: agumon, reason: 'At most 4 copies allowed' };
    expect(applyDeckRules(deckOf(...four), found, refusal, findDetails)).toEqual({
      change: null,
      refusal,
    });
  });

  test('ignores a correction of a card that was already removed', () => {
    expect(apply(four, corrected(gabumon, egg)).numbers).toEqual(numbersOf(...four));
  });
});
