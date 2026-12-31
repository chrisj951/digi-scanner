import type { CardProducts } from './cardProducts';
import { priceArts } from './priceArts';

const priceCard = (products: CardProducts, prices: Record<string, number>) =>
  priceArts({ 'P-159': products }, new Map(Object.entries(prices)));

test('has the price of each art, and the lowest for all others', () => {
  expect(priceCard({ 1: 0, 2: 1, 3: null }, { 1: 5, 2: 12, 3: 0.4 })).toEqual({
    usd: { 'P-159': 5, 'P-159_P1': 12 },
    assumed: { 'P-159': 0.4 },
  });
});

test('uses the cheapest product of an art, also if one has no price', () => {
  const products = { 1: 0, 2: 0, 3: 0, 4: 0 };
  expect(priceCard(products, { 2: 3, 3: 2 }).usd).toEqual({ 'P-159': 2 });
});

test('assumes the lowest price if no product has an art, but all are cheap', () => {
  expect(priceCard({ 585018: '?', 585020: '?' }, { 585018: 0.18, 585020: 0.31 })).toEqual({
    usd: {},
    assumed: { 'P-159': 0.18 },
  });
});

test.each([
  ['is worth something', { 1: 0.2, 2: 1 }],
  ['has no price', { 1: 0.2 }],
])('assumes nothing if an unclear product %s', (_reason, prices) => {
  expect(priceCard({ 1: 0, 2: '?' }, prices as Record<string, number>)).toEqual({
    usd: { 'P-159': 0.2 },
    assumed: {},
  });
});

test('says that an art is sold without a price', () => {
  expect(priceCard({ 1: 0 }, {})).toEqual({ usd: { 'P-159': null }, assumed: {} });
});
