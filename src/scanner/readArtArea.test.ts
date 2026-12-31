import type { Frame } from 'react-native-vision-camera';

import { ART_AREA, readArtArea } from './readArtArea';

const SIZE = 250;
const pixels = new Uint8Array(SIZE * SIZE * 4);
for (let i = 0; i < SIZE * SIZE; i++) pixels.set([i % SIZE, Math.floor(i / SIZE), 200], i * 4);
const frame = {
  width: SIZE,
  height: SIZE,
  orientation: 'up',
  isPlanar: false,
  bytesPerRow: SIZE * 4,
  getPixelBuffer: () => pixels.buffer,
} as unknown as Frame;

/** Its characters are 2 pixels wide, so that a cell is 4 pixels wide. */
const number = { text: 'P-036', left: { x: 190, y: 200 }, right: { x: 200, y: 200 } };

const cell = (area: Uint8Array, column: number, row: number) => {
  const start = (row * ART_AREA.width + column) * 3;
  return [...area.slice(start, start + 3)];
};

test('copies the upper part of the card, where each cell is the average of its pixels', () => {
  const area = readArtArea(frame, number, false);
  expect(area).toHaveLength(ART_AREA.width * ART_AREA.height * 3);
  // 33 cells to the left of the number and 39 above it.
  expect(cell(area, 0, 0)).toEqual([68, 44, 200]);
  expect(cell(area, 36, 27)).toEqual([212, 152, 200]);
});

test('leaves the rarity out of the size of the number', () => {
  const wide = { ...number, text: 'P-036SR', right: { x: 204, y: 200 } };
  expect(readArtArea(frame, wide, true)).toEqual(readArtArea(frame, number, false));
  expect(readArtArea(frame, { ...wide, text: 'P-036S' }, true)).toEqual(
    readArtArea(frame, number, false),
  );
});
