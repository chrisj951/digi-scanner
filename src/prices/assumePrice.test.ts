import { assumePrice } from './assumePrice';

const usd = { 'BT1-010': 0.5, 'BT1-010_P1': 12, 'BT1-010_P2': null };
const prices = { day: '2026-12-30', usd, assumed: { 'BT1-010': 0.4 } };
const agumon = { number: 'BT1-010', name: 'Agumon' };

test.each([
  ['the price of the art itself', 1, 12],
  ['the assumed price for an art that is no product of its own', 3, 0.4],
  ['nothing for an art that is sold without a price', 2, undefined],
])('uses %s', (_what, art, expected) => {
  expect(assumePrice(prices, { ...agumon, art })).toBe(expected);
});

test('knows nothing about other cards, and in prices of older app versions', () => {
  expect(assumePrice(prices, { number: 'BT1-029', name: 'Gabumon' })).toBeUndefined();
  expect(assumePrice({ day: prices.day, usd }, { ...agumon, art: 3 })).toBeUndefined();
});
