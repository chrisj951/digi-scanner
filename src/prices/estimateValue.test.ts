import { estimateValue } from './estimateValue';

const prices = { day: '2026-12-30', usd: { 'BT1-010': 0.5, 'BT1-010_P2': 12 } };
const agumon = { number: 'BT1-010', name: 'Agumon' };

test('adds the price of the art of each copy', () => {
  const cards = [agumon, agumon, { ...agumon, art: 2 }, { ...agumon, stars: 2 }];
  const scans = cards.map((card) => ({ card }));
  expect(estimateValue(prices, scans)).toEqual({ value: 25, unpriced: [] });
});

test('has the cards without a price', () => {
  const gabumon = { card: { number: 'BT1-029', name: 'Gabumon' } };
  expect(estimateValue(prices, [gabumon, { card: agumon }])).toEqual({
    value: 0.5,
    unpriced: [gabumon],
  });
});
