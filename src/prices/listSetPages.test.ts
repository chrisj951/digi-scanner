import data from '../cards/tcgplayerCards.json';
import { listSetPages, toSetPage } from './listSetPages';

test.each([
  ["Hackers' Slumber", data.setPages['BT-23']],
  ['Release Special Booster 1.5', data.setPages['BT01-03B']],
  ['Starter Deck 08: Ulforce Veedramon', data.setPages['ST-8']],
  ['Limited Card Pack -Another Knight-', data.setPages['LM-07']],
  ['Secret Crisis Pre-Release Cards', 'secret-crisis-pre-release-cards'],
])('knows the page of "%s"', (name, page) => {
  expect(toSetPage(name)).toBe(page);
});

test('lists each set of a card once', () => {
  const products = ['X Record', 'Blast Ace', 'X Record'].map((setName) => ({ setName }));
  expect(listSetPages(products)).toEqual(['blast-ace', 'x-record']);
});
