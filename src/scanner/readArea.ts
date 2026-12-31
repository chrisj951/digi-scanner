import type { Frame } from 'react-native-vision-camera';

type Point = { x: number; y: number };

/** A card number, and the middle of its left and right end in upright pixels. */
export type NumberPosition = { text: string; left: Point; right: Point };

/** A part of a card, measured in cells from the middle of the right end of its number. */
export type AreaShape = {
  /** Sets the size of a cell. A character is as wide as the number divided by its length. */
  cellsPerCharacter: number;
  left: number;
  top: number;
  width: number;
  height: number;
  /** Each cell is the average of this many pixels in both directions. */
  samples: number;
};

/** Text positions are upright, while the pixels are stored the way the camera sensor lies. */
function toFrame({ orientation, width, height }: Frame, x: number, y: number): Point {
  'worklet';
  switch (orientation) {
    case 'up':
      return { x, y };
    case 'down':
      return { x: width - 1 - x, y: height - 1 - y };
    case 'left':
      return { x: y, y: height - 1 - x };
    case 'right':
      return { x: width - 1 - y, y: x };
  }
}

/**
 * Copies an area from a frame, as rows of red, green and blue values (0-255). It is upright, even
 * if the card is tilted, and black outside of the picture.
 */
export function readArea(
  frame: Frame,
  { text, left, right }: NumberPosition,
  shape: AreaShape,
): Uint8Array {
  'worklet';
  const { width, height } = frame;
  const { samples } = shape;
  const plane = frame.isPlanar ? frame.getPlanes()[0] : null;
  const pixels = new Uint8Array((plane ?? frame).getPixelBuffer());
  const bytesPerRow = (plane ?? frame).bytesPerRow;
  // YUV frames have a separate brightness plane, which then stands in for all three colors.
  const bytesPerPixel = plane ? 1 : 4;
  const greenOffset = plane ? 0 : 1;
  const blueOffset = plane ? 0 : 2;
  // Where the area starts, and one cell of it to the right along the text.
  const length = text.length * shape.cellsPerCharacter;
  const stepX = (right.x - left.x) / length;
  const stepY = (right.y - left.y) / length;
  const x = right.x + shape.left * stepX - shape.top * stepY;
  const y = right.y + shape.left * stepY + shape.top * stepX;
  const start = toFrame(frame, x, y);
  const next = toFrame(frame, x + stepX, y + stepY);
  const acrossX = next.x - start.x;
  const acrossY = next.y - start.y;

  const area = new Uint8Array(shape.width * shape.height * 3);
  const count = samples * samples;
  let i = 0;
  for (let row = 0; row < shape.height; row++) {
    for (let column = 0; column < shape.width; column++) {
      let red = 0;
      let green = 0;
      let blue = 0;
      for (let sample = 0; sample < count; sample++) {
        const across = column + ((sample % samples) + 0.5) / samples - 0.5;
        const down = row + (Math.floor(sample / samples) + 0.5) / samples - 0.5;
        const pixelX = Math.round(start.x + across * acrossX - down * acrossY);
        const pixelY = Math.round(start.y + across * acrossY + down * acrossX);
        if (pixelX >= 0 && pixelX < width && pixelY >= 0 && pixelY < height) {
          const pixel = pixelY * bytesPerRow + pixelX * bytesPerPixel;
          red += pixels[pixel];
          green += pixels[pixel + greenOffset];
          blue += pixels[pixel + blueOffset];
        }
      }
      area[i] = red / count;
      area[i + 1] = green / count;
      area[i + 2] = blue / count;
      i += 3;
    }
  }
  plane?.dispose();
  return area;
}
