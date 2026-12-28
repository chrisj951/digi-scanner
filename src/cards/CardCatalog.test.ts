import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CardCatalog } from './CardCatalog.ts';

const catalog = new CardCatalog([
  { number: 'BT1-010', name: 'Agumon' },
  { number: 'BT10-040', name: 'Achillesmon' },
  { number: 'ST1-03', name: 'Agumon' },
  { number: 'P-021', name: 'A New World' },
]);

const numbersIn = (text: string) => catalog.findInText(text).map((card) => card.number);

test('finds a card number among other card text', () => {
  assert.deepEqual(numbersIn('Lv.3 Rookie\nReptile\nBT1-010 R\n2000 DP'), ['BT1-010']);
});

test('corrects look-alike characters', () => {
  assert.deepEqual(numbersIn('8TI-O1O'), ['BT1-010']);
  assert.deepEqual(numbersIn('BTl0-04O'), ['BT10-040']);
});

test('accepts other dashes and spaces around them', () => {
  assert.deepEqual(numbersIn('BT1 – 010'), ['BT1-010']);
});

test('handles two-digit and promo numbers', () => {
  assert.deepEqual(numbersIn('ST1-03'), ['ST1-03']);
  assert.deepEqual(numbersIn('ST1-03C'), ['ST1-03']);
  assert.deepEqual(numbersIn('P-021'), ['P-021']);
});

test('ignores unknown numbers and ordinary text', () => {
  assert.deepEqual(numbersIn('BT99-999'), []);
  assert.deepEqual(numbersIn('[Once Per Turn] gain 1 memory. 10-040'), []);
  assert.deepEqual(numbersIn(''), []);
});

test('returns several cards in reading order', () => {
  assert.deepEqual(numbersIn('ST1-03\nBT1-010'), ['ST1-03', 'BT1-010']);
});
