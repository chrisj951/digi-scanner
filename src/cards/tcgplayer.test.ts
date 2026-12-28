import { findTcgplayerSet, toTcgplayerName } from './tcgplayer';

const card = (number: string, name = '') => ({ number, name });

test.each([
  ['BT17-007', 'BT-17'],
  ['BT27-084', 'BT27'],
  ['EX1-001', 'EX-01'],
  ['P-001', 'D-PR'],
  // Sold in combined sets.
  ['BT1-010', 'BT01-03A'],
  ['BT1-083', 'BT01-03B'],
  ['BT19-006', 'BT18-19'],
  ['LM-001', 'BT-15'],
])('knows that %s is sold in %s', (number, set) => {
  expect(findTcgplayerSet(card(number))).toBe(set);
});

test('does not guess the set of an unknown card', () => {
  expect(findTcgplayerSet(card('BT99-001'))).toBeUndefined();
});

test('uses the name on TCGplayer where it differs', () => {
  expect(toTcgplayerName(card('BT17-078', 'Omnimon'))).toBe('Omnimon ACE');
  expect(toTcgplayerName(card('BT17-007', 'Agumon'))).toBe('Agumon');
});
