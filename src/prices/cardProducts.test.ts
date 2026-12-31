import { isProductList, listProducts } from './cardProducts';

test('lists all products of a card, also those without an art', () => {
  const products = [1, 2, 3, 4].map((id) => ({ id }));
  const matches = new Map([
    [1, 'compare' as const],
    [2, 'compare' as const],
    [3, 'leftOut' as const],
    [4, 'compare' as const], // Not compared yet.
  ]);
  expect(listProducts(products, { 1: 2, 2: '?4' }, matches)).toEqual({
    1: 2,
    2: '?',
    3: null,
    4: '?',
  });
});

test.each([
  [true, { 'BT1-010': { 1: 0, 2: '?', 3: null } }],
  [false, null],
  [false, {}],
  [false, { 'BT1-010': null }],
  [false, { 'BT1-010': 'something' }],
  [false, { 'BT1-010': { 1: 'something' } }],
])('is %s for %j', (expected, value) => {
  expect(isProductList(value)).toBe(expected);
});
