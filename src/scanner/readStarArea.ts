import type { Frame } from 'react-native-vision-camera';

import { type NumberPosition, readArea } from './readArea.ts';

/**
 * The part of a card where stars are printed: below its number and left of the cost, together with
 * the rarity next to them. Rows of red, green and blue values (0-255), scaled so that a character
 * of the card number is always 8 pixels wide.
 */
export type StarArea = Uint8Array;

export const STAR_AREA_WIDTH = 72;
export const STAR_AREA_HEIGHT = 48;
/**
 * It is larger than what is printed there, as the text's position comes from an earlier frame, and
 * the card may have moved.
 */
const SHAPE = {
  cellsPerCharacter: 8,
  left: -88,
  top: -4,
  width: STAR_AREA_WIDTH,
  height: STAR_AREA_HEIGHT,
  samples: 1,
};

/** Copies the star area from a frame. It is upright, even if the card is tilted. */
export function readStarArea(frame: Frame, number: NumberPosition): StarArea {
  'worklet';
  return readArea(frame, number, SHAPE);
}
