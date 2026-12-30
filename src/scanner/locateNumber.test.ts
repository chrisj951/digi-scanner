import { locateNumber } from './locateNumber';

const center = { x: 100, y: 50 };
/** A number that rises slightly to the right, 40 pixels long and 10 high. */
const upright = [
  { x: 79, y: 49 },
  { x: 119, y: 41 },
  { x: 121, y: 51 },
  { x: 81, y: 59 },
];
const expected = { text: 'BT1-010', left: { x: 80, y: 54 }, right: { x: 120, y: 46 } };

test.each([
  ['upright', upright],
  // As on Android, where the sensor usually lies to the left. The picture is 1080 pixels wide.
  ['turned to the left', upright.map(({ x, y }) => ({ x: y, y: 1080 - x }))],
  ['turned to the right', upright.map(({ x, y }) => ({ x: 1920 - y, y: x }))],
  ['upside down', upright.map(({ x, y }) => ({ x: 1080 - x, y: 1920 - y }))],
])('finds the ends of a number with corners that are %s', (_description, corners) => {
  expect(locateNumber('BT1-010', center, corners)).toEqual(expected);
});

test('needs all corners', () => {
  expect(locateNumber('BT1-010', center)).toBeNull();
  expect(locateNumber('BT1-010', center, [])).toBeNull();
});
