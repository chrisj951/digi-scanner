import { diffCards } from './diffCards';

/** Each letter is a card. */
const stack = (letters: string) => [...letters].map((name) => ({ number: `BT1-${name}`, name }));
const diff = (left: string, right: string) =>
  diffCards(stack(left), stack(right)).map(
    ({ side, position, card }) => `${side} ${position} ${card.name}`,
  );

test.each([
  ['', '', []],
  ['ABC', 'ABC', []],
  ['ABC', 'AB', ['left 3 C']],
  ['', 'AB', ['right 1 A', 'right 2 B']],
  ['ABCD', 'AXCD', ['left 2 B', 'right 2 X']],
  ['AAB', 'AB', ['left 2 A']],
  ['XABC', 'ABCY', ['left 1 X', 'right 4 Y']],
  ['ABCD', 'BCAD', ['left 1 A', 'right 3 A']],
  ['XAYBZ', 'PAQBR', ['left 1 X', 'right 1 P', 'left 3 Y', 'right 3 Q', 'left 5 Z', 'right 5 R']],
])('compares %s with %s', (left, right, expected) => {
  expect(diff(left, right)).toEqual(expected);
});

test('notices a different name for the same number', () => {
  const card = { number: 'BT1-010', name: 'Agumon' };
  expect(diffCards([card], [{ ...card, name: 'Agumon X' }])).toHaveLength(2);
});

test('notices another art of the same card', () => {
  const card = { number: 'BT17-102', name: 'Greymon' };
  expect(diffCards([card], [{ ...card, stars: 1 }])).toHaveLength(2);
  expect(diffCards([card], [{ ...card, art: 1 }])).toHaveLength(2);
});
