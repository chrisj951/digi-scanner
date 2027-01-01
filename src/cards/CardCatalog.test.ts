import { CardCatalog } from './CardCatalog';
import type { Card, CardDetails, ListedCard } from './types';

const catalog = new CardCatalog([
  { number: 'BT1-010', name: 'Agumon' },
  { number: 'BT10-040', name: 'Achillesmon' },
  { number: 'ST1-03', name: 'Agumon' },
  { number: 'P-021', name: 'A New World' },
]);

const numbersIn = (text: string) => catalog.findInText(text).map((card) => card.number);

test('reports how many cards it holds', () => {
  expect(catalog.size).toBe(4);
});

test('looks up a single number', () => {
  expect(catalog.findByNumber('bt1-010')?.name).toBe('Agumon');
  expect(catalog.findByNumber('BT99-999')).toBeUndefined();
});

test('keeps details apart from the cards, which are saved in collections', () => {
  const details: CardDetails = {
    type: 'Digimon',
    colors: ['Red'],
    traits: [],
    effects: {},
    keywords: [],
  };
  const agumon = { number: 'BT1-010', name: 'Agumon' };
  const detailed = new CardCatalog([{ ...agumon, details }]);
  expect(detailed.findDetails('bt1-010')).toEqual(details);
  expect(detailed.findByNumber('BT1-010')).toEqual(agumon);
  expect(detailed.search('agumon')).toEqual([agumon]);
  expect(detailed.findInText('BT1-010')).toEqual([agumon]);
  expect(catalog.findDetails('BT1-010')).toBeUndefined();
});

test('searches by part of a name or number, sorted by name and number', () => {
  const search = (query: string) => catalog.search(query).map((card) => card.number);
  expect(search('mon')).toEqual(['BT10-040', 'BT1-010', 'ST1-03']);
  expect(search('bt1010')).toEqual(['BT1-010']);
  expect(search(' ')).toEqual([]);
});

test('finds cards by anything, newest set and highest number first', () => {
  const found = catalog.findAll((card) => card.number !== 'ST1-03');
  expect(found.map((card) => card.number)).toEqual(['BT10-040', 'BT1-010', 'P-021']);
});

test('finds the closest names first, then numbers, and then text', () => {
  const card = (number: string, name: string, main?: string): ListedCard => ({
    number,
    name,
    details: main
      ? { type: 'Digimon', colors: [], traits: [], keywords: [], effects: { main } }
      : undefined,
  });
  const ranked = new CardCatalog([
    card('BT9-001', 'Patamon', 'Delete 1 [Greymon].'),
    card('BT8-001', 'MetalGreymon', 'Digivolve from [Greymon].'),
    card('BT7-001', 'Ancient Greymon'),
    card('BT6-001', 'Copy (Greymon)'),
    card('BT5-001', 'Greymon (X Antibody)'),
    card('BT4-001', 'Greymon'),
    card('BT3-001', 'Greymon'),
    card('BT2-001', 'Gabumon', 'Gain 1 memory.'),
    card('BT1-001', 'Biyomon', 'You may treat this as BT4-001.'),
  ]);
  const search = (query: string, matches: (card: Card) => boolean = () => true) =>
    ranked.searchAll(query, matches).map(({ number }) => number.split('-')[0]);
  expect(search(' greymon ')).toEqual(['BT4', 'BT3', 'BT5', 'BT7', 'BT6', 'BT8', 'BT9']);
  expect(search('greymon', ({ name }) => name !== 'Greymon')).toEqual([
    'BT5',
    'BT7',
    'BT6',
    'BT8',
    'BT9',
  ]);
  expect(search('bt4-001')).toEqual(['BT4', 'BT1']);
  expect(search(' ')).toHaveLength(9);
});

test('lists the sets of all cards in the order of their numbers', () => {
  const numbers = ['ST1-03', 'BT10-040', 'P-021', 'BT2-001', 'BT1-010', 'BT1-029'];
  const { sets } = new CardCatalog(numbers.map((number) => ({ number, name: 'Agumon' })));
  expect(sets).toEqual(['BT1', 'BT2', 'BT10', 'P', 'ST1']);
});

test('finds a card number among other card text', () => {
  expect(numbersIn('Lv.3 Rookie\nReptile\nBT1-010 R\n2000 DP')).toEqual(['BT1-010']);
});

test('corrects look-alike characters', () => {
  expect(numbersIn('8TI-O1O')).toEqual(['BT1-010']);
  expect(numbersIn('BTl0-04O')).toEqual(['BT10-040']);
});

test('accepts other dashes and spaces around them', () => {
  expect(numbersIn('BT1 – 010')).toEqual(['BT1-010']);
});

test('handles two-digit and promo numbers', () => {
  expect(numbersIn('ST1-03')).toEqual(['ST1-03']);
  expect(numbersIn('ST1-03C')).toEqual(['ST1-03']);
  expect(numbersIn('P-021')).toEqual(['P-021']);
});

test('ignores unknown numbers and ordinary text', () => {
  expect(numbersIn('BT99-999')).toEqual([]);
  expect(numbersIn('[Once Per Turn] gain 1 memory. 10-040')).toEqual([]);
  expect(numbersIn('')).toEqual([]);
});

test('returns several cards in reading order', () => {
  expect(numbersIn('ST1-03\nBT1-010')).toEqual(['ST1-03', 'BT1-010']);
});
