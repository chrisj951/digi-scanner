import { tcgplayerCartUrl, writeCartLine } from './tcgplayerCart';

jest.mock('../cards/tcgplayerProducts.json', () => ({
  'BT1-010': { 229820: 0, 229821: null, 279009: 2, 300000: 2, 515604: '?' },
}));

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };

test.each([
  ['the product with the normal art', agumon, '3-229820'],
  ['the product with another art', { ...agumon, art: 2 }, '3-279009'],
  ['the name if the product is not known', gabumon, '3 Gabumon [BT01-03A] BT1-029'],
])('asks TCGplayer for %s', (_, card, line) => {
  expect(writeCartLine({ card, count: 3 })).toBe(line);
});

test.each([
  ['art has no known product', { ...agumon, art: 1 }],
  ['set is not known', { number: 'BT99-001', name: 'Futuremon' }],
])('does not guess if the %s', (_, card) => {
  expect(writeCartLine({ card, count: 1 })).toBeNull();
});

test('fills in Mass Entry', () => {
  expect(tcgplayerCartUrl(['4-684754', '1 A & B [BT-17] BT17-001'])).toBe(
    'https://www.tcgplayer.com/massentry?productline=Digimon%20Card%20Game' +
      '&c=4-684754%7C%7C1%20A%20%26%20B%20%5BBT-17%5D%20BT17-001',
  );
});
