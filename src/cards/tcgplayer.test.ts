import { findTcgplayerSet, tcgplayerUrl, toTcgplayerName } from './tcgplayer';
import data from './tcgplayerCards.json';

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

const SEARCH = 'https://www.tcgplayer.com/search/digimon-card-game';

test('searches for a card within all sets that it is sold in', () => {
  expect(tcgplayerUrl(card('P-178', 'Sagittarimon'))).toBe(
    `${SEARCH}/product?setName=digimon-promotion-cards%7Climited-card-pack-another-knight` +
      '&productLineName=digimon-card-game&q=Sagittarimon',
  );
});

test('searches for a card that is not in the list within its set and all limited sets', () => {
  const url = tcgplayerUrl(card('BT17-999', 'New'));
  expect(new URL(url).searchParams.get('setName')?.split('|')).toEqual([
    'secret-crisis',
    'special-limited-set',
    'limited-card-pack-billion-bullet',
    'limited-card-pack-another-knight',
    'limited-card-pack-final-crest',
    'limited-card-pack-distancia-cero',
  ]);
});

test('searches for a card of an unknown set in all sets', () => {
  expect(tcgplayerUrl(card('BT99-001', 'A & B'))).toBe(
    `${SEARCH}/product?productLineName=digimon-card-game&q=A%20%26%20B`,
  );
});

test('knows the page of every set', () => {
  const codes = [...Object.values(data.sets), ...Object.values(data.cardSets)];
  expect(Object.keys(data.setPages).sort()).toEqual([...new Set(codes)].sort());
});
