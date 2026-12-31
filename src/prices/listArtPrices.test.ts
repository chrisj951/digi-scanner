import { listArtPrices } from './listArtPrices';

test('lists the arts of a card that have a price in order', () => {
  const usd = {
    'BT1-010_P1': null,
    'BT1-010_P10': 9,
    'BT1-010_P2': 7.8,
    'BT1-010': 0.26,
    'BT1-0101': 1,
    'BT1-011_P3': 2,
  };
  expect(listArtPrices({ day: '2026-12-30', usd }, 'BT1-010')).toEqual([
    { art: 0, price: 0.26 },
    { art: 2, price: 7.8 },
    { art: 10, price: 9 },
  ]);
});
