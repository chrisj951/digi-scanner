import type { CardColor, CardDetails, CardType } from '../cards/types';
import { sortCards } from './sortCards';

const detailsOf = (type: CardType, colors: CardColor[], level?: number): CardDetails => ({
  type,
  colors,
  level,
  traits: [],
  effects: {},
  keywords: [],
});

/** Sorts cards that are given in the opposite of the expected order. */
function expectOrder(cards: [cardNumber: string, details?: CardDetails][]) {
  const details = new Map(cards.map(([number, cardDetails]) => [number, cardDetails]));
  const numbers = cards.map(([number]) => number);
  const scans = [...numbers]
    .reverse()
    .map((number, index) => ({ id: index + 1, card: { number, name: number } }));
  const sorted = sortCards(scans, (number) => details.get(number));
  expect(sorted.map(({ card }) => card.number)).toEqual(numbers);
}

test('sorts by type, with dual cards among the Digimon and unknown cards last', () => {
  expectOrder([
    ['BT9-001', detailsOf('Digi-Egg', ['White'], 2)],
    ['BT8-001', detailsOf('Digimon', ['Red'], 3)],
    ['BT7-001', detailsOf('Dual', ['Red'], 4)],
    ['BT6-001', detailsOf('Digimon', ['Red'], 5)],
    ['BT5-001', detailsOf('Tamer', ['Red'])],
    ['BT4-001', detailsOf('Option', ['Red'])],
    ['BT3-001'],
  ]);
});

test('sorts Digimon by level before color, and those without a level last', () => {
  expectOrder([
    ['BT1-004', detailsOf('Digimon', ['White'], 3)],
    ['BT1-003', detailsOf('Digimon', ['Blue'], 4)],
    ['BT1-002', detailsOf('Digimon', ['Red'], 7)],
    ['BT1-001', detailsOf('Digimon', ['Red'])],
  ]);
});

test('ignores the level of other cards', () => {
  expectOrder([
    ['BT1-002', detailsOf('Digi-Egg', ['Red'])],
    ['BT1-001', detailsOf('Digi-Egg', ['Blue'], 2)],
  ]);
});

test('sorts by main color, then by second color', () => {
  expectOrder([
    ['BT1-009', detailsOf('Tamer', ['Red'])],
    ['BT1-008', detailsOf('Tamer', ['Red', 'Blue'])],
    ['BT1-007', detailsOf('Tamer', ['Blue'])],
    ['BT1-006', detailsOf('Tamer', ['Yellow'])],
    ['BT1-005', detailsOf('Tamer', ['Green'])],
    ['BT1-004', detailsOf('Tamer', ['Black'])],
    ['BT1-003', detailsOf('Tamer', ['Purple'])],
    ['BT1-002', detailsOf('Tamer', ['White'])],
  ]);
});

test('sorts by card number, with sets in numeric order', () => {
  const option = detailsOf('Option', ['Red']);
  expectOrder([
    ['BT2-100', option],
    ['BT10-009', option],
    ['BT10-090', option],
    ['EX1-001', option],
    ['P-021', option],
    ['ST1-03', option],
  ]);
});

test('keeps copies in order and the given list unchanged', () => {
  const card = { number: 'BT1-010', name: 'Agumon' };
  const egg = { number: 'BT1-001', name: 'Yokomon' };
  const scans = [
    { id: 1, card },
    { id: 2, card },
    { id: 3, card: egg },
  ];
  const sorted = sortCards(scans, (number) =>
    detailsOf(number === egg.number ? 'Digi-Egg' : 'Digimon', ['Red']),
  );
  expect(sorted.map(({ id }) => id)).toEqual([3, 1, 2]);
  expect(scans.map(({ id }) => id)).toEqual([1, 2, 3]);
});
