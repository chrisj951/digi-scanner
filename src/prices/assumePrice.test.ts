import { assumePrice } from './assumePrice';

jest.mock('../cards/tcgplayerArtNames.json', () => ({
  'BT1-010': { 0: 'Agumon', 2: 'Agumon (Store Champion)' },
}));
jest.mock('../cards/tcgplayerUnclearCards.json', () => ['BT1-029']);

const prices = {
  day: '2026-12-30',
  usd: { 'BT1-010': 0.5, 'BT1-010_P1': 12, 'BT1-029': 0.2 },
};
const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };

test('uses the price of the art itself', () => {
  expect(assumePrice(prices, { ...agumon, art: 1 })).toBe(12);
  expect(assumePrice(prices, gabumon)).toBe(0.2);
});

test('assumes the lowest price for an art that is no product of its own', () => {
  expect(assumePrice(prices, { ...agumon, art: 3 })).toBe(0.5);
});

test.each([
  ['its product has no price', { ...agumon, art: 2 }],
  ['the card has an unclear product', { ...gabumon, art: 1 }],
  ['no art of the card has a price', { number: 'EX14-009', name: 'Card' }],
])('assumes nothing if %s', (_reason, card) => {
  expect(assumePrice(prices, card)).toBeUndefined();
});
