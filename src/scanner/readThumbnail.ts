import type { Frame } from 'react-native-vision-camera';

import type { Thumbnail } from './types.ts';

const COLUMNS = 16;
const ROWS = 12;
/** Each cell averages a grid of this many pixels in both directions. */
const SAMPLES = 4;

/** Shrinks a frame to a few cells, enough to notice something moving. */
export function readThumbnail(frame: Frame): Thumbnail {
  'worklet';
  // YUV frames have a separate brightness plane. In RGB, green comes closest.
  const plane = frame.isPlanar ? frame.getPlanes()[0] : null;
  const pixels = new Uint8Array((plane ?? frame).getPixelBuffer());
  const bytesPerRow = (plane ?? frame).bytesPerRow;
  const bytesPerPixel = plane ? 1 : 4;
  const channel = plane ? 0 : 1;

  const thumbnail: Thumbnail = [];
  for (let cell = 0; cell < COLUMNS * ROWS; cell++) {
    const column = cell % COLUMNS;
    const row = Math.floor(cell / COLUMNS);
    let sum = 0;
    for (let sample = 0; sample < SAMPLES * SAMPLES; sample++) {
      const xInCell = ((sample % SAMPLES) + 0.5) / SAMPLES;
      const yInCell = (Math.floor(sample / SAMPLES) + 0.5) / SAMPLES;
      const x = Math.floor(((column + xInCell) / COLUMNS) * frame.width);
      const y = Math.floor(((row + yInCell) / ROWS) * frame.height);
      sum += pixels[y * bytesPerRow + x * bytesPerPixel + channel];
    }
    thumbnail.push(Math.round(sum / (SAMPLES * SAMPLES)));
  }
  plane?.dispose();
  return thumbnail;
}
