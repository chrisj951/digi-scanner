import { extractLookupKeys, toLookupKey } from './cardNumber';

test('gives look-alike numbers the same key', () => {
  expect(toLookupKey('bt1-010')).toBe(toLookupKey('8TI-QID'));
  expect(toLookupKey('ST12-06')).toBe(toLookupKey('5T|Z-DG'));
});

test('extracts each possible number once', () => {
  expect(extractLookupKeys('BT1-010 BT1-010')).toEqual([
    toLookupKey('BT1-010'),
    toLookupKey('BT1-01'),
  ]);
});

test('finds a number that directly follows another dash', () => {
  expect(extractLookupKeys('X-BT1-010')).toContain(toLookupKey('BT1-010'));
});

test('skips dashed numbers without letters', () => {
  expect(extractLookupKeys('10-040')).toEqual([]);
});
