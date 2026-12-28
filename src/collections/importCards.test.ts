import { CardCatalog } from '../cards/CardCatalog';
import { exportCards, type ExportFormat } from './exportCards';
import { importCards, looksLikeCardList } from './importCards';

const agumon = { number: 'BT17-007', name: 'Agumon' };
const otherAgumon = { number: 'BT17-029', name: 'Agumon' };
const omnimon = { number: 'BT17-078', name: 'Omnimon' };
const starter = { number: 'ST1-03', name: 'Agumon' };
const promo = { number: 'P-012', name: 'Tai Kamiya (V-Tamer)' };
const trio = { number: 'BT11-095', name: 'Taiki, Kiriha, & Nene' };
const all = [agumon, otherAgumon, omnimon, starter, promo, trio];
const catalog = new CardCatalog(all);

const read = (text: string) => importCards(text, catalog);

test.each<ExportFormat>(['tcgplayer', 'digimonCardIoDeck', 'digimonCardIoCollection'])(
  'reads its own %s list',
  (format) => {
    const cards = [...all, trio];
    expect(read(exportCards(cards, format).text)).toEqual({ cards, unreadable: [] });
  },
);

test.each([
  ['2 BT17-007', [agumon, agumon]],
  ['2x Agumon bt17-007', [agumon, agumon]],
  ['2 Agumon (BT17-007)', [agumon, agumon]],
  ['BT17-007', [agumon]],
  ['BT17-007,2', [agumon, agumon]],
  ['2,BT17-007', [agumon, agumon]],
  // Alternate arts have the number of the card with a suffix.
  ['BT17-007_P1,1', [agumon]],
  ['Taiki, Kiriha, & Nene BT11-095', [trio]],
])('reads %s', (line, cards) => {
  expect(read(line)).toEqual({ cards, unreadable: [] });
});

test('uses the header of a CSV file to find the quantity', () => {
  const csv = [
    'Product ID,Name,Number,Rarity,"Quantity"',
    '123,"Taiki, Kiriha, & Nene",BT11-095,R,2',
    '456,Agumon,BT17-007 R,R,1',
    '789,Agumon,BT17-007 R,R',
  ];
  expect(read(csv.join('\r\n'))).toEqual({
    cards: [trio, trio, agumon],
    unreadable: ['789,Agumon,BT17-007 R,R'],
  });
  expect(read('Number\tQty\nST1-03\t2').cards).toEqual([starter, starter]);
});

test('reads TCGplayer lines without a number if only one card matches', () => {
  expect(read('2 Omnimon ACE [BT-17]\nOmnimon ACE\n1 Agumon [ST-1]').cards).toEqual([
    omnimon,
    omnimon,
    omnimon,
    starter,
  ]);
  expect(read('1 Agumon [BT-17]\n1 Agumon').unreadable).toHaveLength(2);
});

test.each([
  ['2 Agumon BT17-007 1 Omnimon [BT', true],
  ['BT17-007,2,Normal BT17-029,1,Normal', true],
  ['BT17-007 spares', false],
  ['2 blue decks', false],
  ['Box 1', false],
])('tells whether %s is a card list', (text, expected) => {
  expect(looksLikeCardList(text)).toBe(expected);
});

test('skips empty lines and comments, and reports what it can’t read', () => {
  const unreadable = ['Digi-Eggs', '1 New BT99-001', '0 BT17-007', '123456 BT17-007', 'BT17-007,x'];
  expect(read(['// Deck', '', ...unreadable, '1 BT17-007'].join('\n'))).toEqual({
    cards: [agumon],
    unreadable,
  });
});
