import type { Frame } from 'react-native-vision-camera';

import type { TextLine } from './types.ts';

/**
 * The part of a card where stars are printed: below its number and left of the cost, together with
 * the rarity next to them. Rows of red, green and blue values (0-255), scaled so that a character
 * of the card number is always `CHARACTER_WIDTH` wide.
 */
export type StarArea = number[];

export const STAR_AREA_WIDTH = 52;
export const STAR_AREA_HEIGHT = 30;
const CHARACTER_WIDTH = 8;
/** Where the area starts, from the middle of the right end of the card number. */
const LEFT = -82;
const TOP = 3;

/** Copies the star area from a frame, given the line with the card number in upright pixels. */
export function readStarArea(frame: Frame, { text, x, y, width }: TextLine): StarArea {
  'worklet';
  const plane = frame.isPlanar ? frame.getPlanes()[0] : null;
  const pixels = new Uint8Array((plane ?? frame).getPixelBuffer());
  const bytesPerRow = (plane ?? frame).bytesPerRow;
  // YUV frames have a separate brightness plane, which then stands in for all three colors.
  const bytesPerPixel = plane ? 1 : 4;
  const { orientation } = frame;
  const isSideways = orientation === 'left' || orientation === 'right';
  const uprightWidth = isSideways ? frame.height : frame.width;
  const uprightHeight = isSideways ? frame.width : frame.height;
  const scale = width / (text.length * CHARACTER_WIDTH);

  const area: StarArea = [];
  for (let i = 0; i < STAR_AREA_WIDTH * STAR_AREA_HEIGHT; i++) {
    const column = LEFT + (i % STAR_AREA_WIDTH);
    const row = TOP + Math.floor(i / STAR_AREA_WIDTH);
    const uprightX = Math.round(x + width / 2 + column * scale);
    const uprightY = Math.round(y + row * scale);
    const isInside =
      uprightX >= 0 && uprightX < uprightWidth && uprightY >= 0 && uprightY < uprightHeight;
    // Text positions are upright, while the pixels are stored the way the camera sensor lies.
    let frameX = uprightX;
    let frameY = uprightY;
    if (orientation === 'left') {
      frameX = uprightY;
      frameY = uprightWidth - 1 - uprightX;
    } else if (orientation === 'right') {
      frameX = uprightHeight - 1 - uprightY;
      frameY = uprightX;
    } else if (orientation === 'down') {
      frameX = uprightWidth - 1 - uprightX;
      frameY = uprightHeight - 1 - uprightY;
    }
    const start = frameY * bytesPerRow + frameX * bytesPerPixel;
    for (let channel = 0; channel < 3; channel++) {
      area.push(isInside ? pixels[start + (plane ? 0 : channel)] : 0);
    }
  }
  plane?.dispose();
  return area;
}
