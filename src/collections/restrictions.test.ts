import restrictions from './restrictions.json';

// Catches mistakes when the list is updated by hand.
const cardNumber = /^(?:[A-Z]+\d*)-\d{2,3}$/;
const limited = Object.values(restrictions.limits).flatMap((cards) => Object.keys(cards));

test('has a date and limits below the usual one', () => {
  expect(restrictions.effective).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  for (const max of Object.keys(restrictions.limits)) expect(max).toMatch(/^[0-3]$/);
});

test('has each card under one limit only', () => {
  for (const number of limited) expect(number).toMatch(cardNumber);
  expect(new Set(limited).size).toBe(limited.length);
});

test('has cards on both sides of each banned pair', () => {
  for (const { a, b } of restrictions.bannedPairs) {
    for (const side of [Object.keys(a), Object.keys(b)]) {
      expect(side).not.toHaveLength(0);
      for (const number of side) expect(number).toMatch(cardNumber);
    }
  }
});
