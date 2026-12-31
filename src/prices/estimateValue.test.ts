import { estimateValue } from './estimateValue';

const prices = { day: '2026-12-30', usd: { 'BT1-010': 0.5, 'BT1-010_P2': 12 } };
const agumon = { number: 'BT1-010', name: 'Agumon' };

test('adds the price of the art of each copy', () => {
  const cards = [agumon, agumon, { ...agumon, art: 2 }, { ...agumon, stars: 2 }];
  expect(estimateValue(prices, cards)).toEqual({ value: 25, unpricedCount: 0 });
});

test('counts cards without a price', () => {
  const cards = [agumon, { number: 'BT1-029', name: 'Gabumon' }];
  expect(estimateValue(prices, cards)).toEqual({ value: 0.5, unpricedCount: 1 });
});
