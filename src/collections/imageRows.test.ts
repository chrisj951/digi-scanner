import { toImageRows } from './imageRows';

const entries = (count: number) => Array.from({ length: count }, (_, i) => i);

test('puts three cards next to each other, like the images of a deck', () => {
  expect(toImageRows(entries(4))).toEqual({ rows: [[0, 1, 2], [3]], columns: 3 });
  expect(toImageRows(entries(90)).columns).toBe(3);
});

test.each([91, 240, 500, 4750])(
  'keeps all of %i cards in one image that is not too tall',
  (count) => {
    const { rows, columns } = toImageRows(entries(count));
    expect(rows.flat()).toEqual(entries(count));
    expect((rows.length * 1.6) / columns).toBeLessThan(17);
  },
);
