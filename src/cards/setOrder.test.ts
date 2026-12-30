import { compareNewestFirst } from './setOrder';
import releases from './setReleases.json';

const sorted = (numbers: string[]) =>
  numbers
    .map((number) => ({ number, name: 'Agumon' }))
    .sort(compareNewestFirst)
    .map(({ number }) => number);

test('sorts by release and then by number, newest and highest first', () => {
  expect(sorted(['BT2-001', 'BT10-040', 'EX1-001', 'BT2-112', 'BT6-001', 'BT7-001'])).toEqual([
    'BT10-040',
    'BT7-001',
    'EX1-001',
    'BT6-001',
    'BT2-112',
    'BT2-001',
  ]);
});

test('puts sets that are not listed yet on top', () => {
  expect(sorted(['BT99-001', 'BT28-001', 'BT100-001'])).toEqual([
    'BT100-001',
    'BT99-001',
    'BT28-001',
  ]);
});

test('puts promos and limited cards last, as they have no release of their own', () => {
  expect(sorted(['P-021', 'ST1-03', 'LM-001'])).toEqual(['ST1-03', 'LM-001', 'P-021']);
});

// Catches mistakes when the list is updated by hand.
test('lists each set once', () => {
  const sets = [...releases.running, ...releases.oldestFirst];
  for (const set of sets) expect(set).toMatch(/^[A-Z]+\d*$/);
  expect(new Set(sets).size).toBe(sets.length);
});
