import type { Frame } from 'react-native-vision-camera';

import { readThumbnail } from './readThumbnail';

const WIDTH = 64;
const HEIGHT = 48;
/** The left half is dark and the right half is bright. */
const brightnessAt = (x: number) => (x < WIDTH / 2 ? 10 : 200);
const expected = Array.from({ length: 16 * 12 }, (_, cell) => (cell % 16 < 8 ? 10 : 200));

/** Rows are padded, as they often are in real frames. */
function pixelsOf(bytesPerPixel: number, channel: number, bytesPerRow: number): ArrayBuffer {
  const pixels = new Uint8Array(bytesPerRow * HEIGHT).fill(99);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      pixels[y * bytesPerRow + x * bytesPerPixel + channel] = brightnessAt(x);
    }
  }
  return pixels.buffer;
}

test('shrinks an RGB frame', () => {
  const bytesPerRow = WIDTH * 4 + 16;
  const frame = {
    isPlanar: false,
    width: WIDTH,
    height: HEIGHT,
    bytesPerRow,
    getPixelBuffer: () => pixelsOf(4, 1, bytesPerRow),
  } as unknown as Frame;
  expect(readThumbnail(frame)).toEqual(expected);
});

test('shrinks the brightness plane of a YUV frame, and releases it', () => {
  const bytesPerRow = WIDTH + 8;
  const plane = {
    bytesPerRow,
    getPixelBuffer: () => pixelsOf(1, 0, bytesPerRow),
    dispose: jest.fn(),
  };
  const frame = { isPlanar: true, width: WIDTH, height: HEIGHT, getPlanes: () => [plane] };
  expect(readThumbnail(frame as unknown as Frame)).toEqual(expected);
  expect(plane.dispose).toHaveBeenCalledTimes(1);
});
