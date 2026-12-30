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

// The same as `toFrame` in `readStarArea.ts`, for an upright picture of 1080 x 1920 pixels.
test.each([
  ['up', upright],
  ['down', upright.map(({ x, y }) => ({ x: 1079 - x, y: 1919 - y }))],
  ['left', upright.map(({ x, y }) => ({ x: y, y: 1079 - x }))],
  ['right', upright.map(({ x, y }) => ({ x: 1919 - y, y: x }))],
] as const)('finds the ends of a number with corners that lie %s', (orientation, corners) => {
  expect(locateNumber('BT1-010', center, orientation, corners)).toEqual(expected);
});

test('finds the ends of a number that runs upwards or is upside down', () => {
  const upwards = upright.map(({ x, y }) => ({ x: y, y: -x }));
  expect(locateNumber('BT1-010', center, 'up', upwards)).toEqual({
    text: 'BT1-010',
    left: { x: 104, y: 70 },
    right: { x: 96, y: 30 },
  });
  const upsideDown = upright.map(({ x, y }) => ({ x: -x, y: -y }));
  expect(locateNumber('BT1-010', center, 'up', upsideDown)).toEqual({
    text: 'BT1-010',
    left: { x: 120, y: 46 },
    right: { x: 80, y: 54 },
  });
});

test('needs all corners', () => {
  expect(locateNumber('BT1-010', center, 'up')).toBeNull();
  expect(locateNumber('BT1-010', center, 'up', [])).toBeNull();
});
