import type { Frame } from 'react-native-vision-camera';

import { readStarArea, STAR_AREA_HEIGHT, STAR_AREA_WIDTH } from './readStarArea';

const WIDTH = 160;
const HEIGHT = 100;
/** Its characters are 8 pixels wide, so that the area is neither shrunk nor enlarged. */
const line = { text: 'BT17-102', x: 110, y: 40, width: 64, height: 18 };

type Orientation = Frame['orientation'];

/** What an upright pixel looks like: a different color at every place. */
const colorAt = (x: number, y: number) => [x, y, 200];

function createFrame(orientation: Orientation, isPlanar = false) {
  const isSideways = orientation === 'left' || orientation === 'right';
  const width = isSideways ? HEIGHT : WIDTH;
  const height = isSideways ? WIDTH : HEIGHT;
  const bytesPerPixel = isPlanar ? 1 : 4;
  const bytesPerRow = width * bytesPerPixel + 8;
  const pixels = new Uint8Array(bytesPerRow * height);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const [column, row] = {
        up: [x, y],
        down: [WIDTH - 1 - x, HEIGHT - 1 - y],
        // Turning these pictures by 90 degrees to the right or left makes them upright.
        left: [y, WIDTH - 1 - x],
        right: [HEIGHT - 1 - y, x],
      }[orientation];
      const start = row * bytesPerRow + column * bytesPerPixel;
      if (isPlanar) pixels[start] = x;
      else pixels.set(colorAt(x, y), start);
    }
  }
  const buffer = { bytesPerRow, getPixelBuffer: () => pixels.buffer, dispose: jest.fn() };
  const frame = { ...buffer, width, height, orientation, isPlanar, getPlanes: () => [buffer] };
  return { frame: frame as unknown as Frame, plane: buffer };
}

/** The color at a place in the area. */
const pixel = (area: number[], column: number, row: number) => {
  const start = (row * STAR_AREA_WIDTH + column) * 3;
  return area.slice(start, start + 3);
};

test.each<Orientation>(['up', 'down', 'left', 'right'])(
  'copies what is below the number and left of the cost from a frame that lies %s',
  (orientation) => {
    const area = readStarArea(createFrame(orientation).frame, line);
    expect(area).toHaveLength(STAR_AREA_WIDTH * STAR_AREA_HEIGHT * 3);
    expect(pixel(area, 0, 0)).toEqual(colorAt(60, 43));
    expect(pixel(area, 46, 29)).toEqual(colorAt(106, 72));
  },
);

test('scales with the size of the number', () => {
  const area = readStarArea(createFrame('up').frame, { ...line, width: 32 });
  expect(pixel(area, 0, 1)).toEqual(colorAt(85, 42));
});

test('is black outside of the picture', () => {
  const area = readStarArea(createFrame('up').frame, { ...line, x: 40, y: 80 });
  expect(pixel(area, 0, 0)).toEqual([0, 0, 0]);
  expect(pixel(area, 46, 29)).toEqual([0, 0, 0]);
});

test('uses the brightness of a planar frame for all colors', () => {
  const { frame, plane } = createFrame('up', true);
  expect(pixel(readStarArea(frame, line), 0, 0)).toEqual([60, 60, 60]);
  expect(plane.dispose).toHaveBeenCalled();
});
