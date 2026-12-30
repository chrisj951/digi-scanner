import type { Frame } from 'react-native-vision-camera';

type Point = { x: number; y: number };

/** A card number, and the middle of its left and right end in upright pixels. */
export type NumberPosition = { text: string; left: Point; right: Point };

/**
 * The part of a card where stars are printed: below its number and left of the cost, together with
 * the rarity next to them. Rows of red, green and blue values (0-255), scaled so that a character
 * of the card number is always `CHARACTER_WIDTH` wide.
 */
export type StarArea = Uint8Array;

export const STAR_AREA_WIDTH = 72;
export const STAR_AREA_HEIGHT = 48;
const CHARACTER_WIDTH = 8;
/**
 * Where the area starts, from the middle of the right end of the card number. It is larger than what
 * is printed there, as the text's position comes from an earlier frame, and the card may have moved.
 */
const LEFT = -88;
const TOP = -4;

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

/** Copies the star area from a frame. It is upright, even if the card is tilted. */
export function readStarArea(frame: Frame, { text, left, right }: NumberPosition): StarArea {
  'worklet';
  const { width, height } = frame;
  const plane = frame.isPlanar ? frame.getPlanes()[0] : null;
  const pixels = new Uint8Array((plane ?? frame).getPixelBuffer());
  const bytesPerRow = (plane ?? frame).bytesPerRow;
  // YUV frames have a separate brightness plane, which then stands in for all three colors.
  const bytesPerPixel = plane ? 1 : 4;
  // Where the area starts, and one pixel of it to the right along the text.
  const length = text.length * CHARACTER_WIDTH;
  const stepX = (right.x - left.x) / length;
  const stepY = (right.y - left.y) / length;
  const x = right.x + LEFT * stepX - TOP * stepY;
  const y = right.y + LEFT * stepY + TOP * stepX;
  const start = toFrame(frame, x, y);
  const next = toFrame(frame, x + stepX, y + stepY);
  const acrossX = next.x - start.x;
  const acrossY = next.y - start.y;

  const area = new Uint8Array(STAR_AREA_WIDTH * STAR_AREA_HEIGHT * 3);
  let i = 0;
  for (let row = 0; row < STAR_AREA_HEIGHT; row++) {
    for (let column = 0; column < STAR_AREA_WIDTH; column++) {
      const pixelX = Math.round(start.x + column * acrossX - row * acrossY);
      const pixelY = Math.round(start.y + column * acrossY + row * acrossX);
      if (pixelX >= 0 && pixelX < width && pixelY >= 0 && pixelY < height) {
        const pixel = pixelY * bytesPerRow + pixelX * bytesPerPixel;
        area[i] = pixels[pixel];
        area[i + 1] = pixels[pixel + (plane ? 0 : 1)];
        area[i + 2] = pixels[pixel + (plane ? 0 : 2)];
      }
      i += 3;
    }
  }
  plane?.dispose();
  return area;
}
