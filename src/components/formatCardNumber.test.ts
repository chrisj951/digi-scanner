import { formatCardNumber } from './formatCardNumber';

test.each([
  [{}, 'P-035'],
  [{ stars: 2 }, 'P-035 ★★'],
  [{ stars: 'SP' as const }, 'P-035 SP'],
  [{ art: 4 }, 'P-035, alternate art 4'],
  // Known stars stay, whichever alternate art was picked.
  [{ stars: 1, art: 4 }, 'P-035 ★'],
  [{ stars: 'SP' as const, art: 4 }, 'P-035 SP'],
  [{ stars: 1, art: 0 }, 'P-035'],
])('formats %j as %s', (art, expected) => {
  expect(formatCardNumber({ number: 'P-035', ...art })).toBe(expected);
});
