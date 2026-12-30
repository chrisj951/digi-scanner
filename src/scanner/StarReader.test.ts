import { StarReader } from './StarReader';

test('reports the stars of each scan once, when they were read often enough', () => {
  const reader = new StarReader();
  const read = (scan: string, ...reads: (number | null)[]) =>
    reads.map((stars) => reader.update(scan, stars));

  expect(reader.needs('1')).toBe(true);
  expect(read('1', 1, null, 0, 1)).toEqual([null, null, null, null]);
  expect(reader.needs('1')).toBe(true);
  expect(read('1', 1, 1, 0, 0, 0)).toEqual([1, null, null, null, null]);
  expect(reader.needs('1')).toBe(false);

  expect(reader.needs('2')).toBe(true);
  expect(read('2', 0, 0, 0)).toEqual([null, null, 0]);
});

test('gives up on cards without anything to read', () => {
  const reader = new StarReader();
  for (let i = 0; i < 10; i++) {
    expect(reader.needs('1')).toBe(true);
    reader.update('1', null);
  }
  expect(reader.needs('1')).toBe(false);
  expect(reader.needs('2')).toBe(true);
});
