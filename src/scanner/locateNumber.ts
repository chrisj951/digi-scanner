import type { Frame } from 'react-native-vision-camera';

import type { NumberPosition } from './readStarArea.ts';

type Point = { x: number; y: number };

/**
 * Finds the ends of a card number from its center in upright pixels and its corners, which start at
 * the top left of the text. The corners can lie the way the camera sensor does, unlike the center,
 * so only the length and direction of the text are taken from them, and then turned upright.
 *
 * The text can run in any direction in there: a phone that lies flat above the cards can't tell
 * which side is up, and so upright can be wrong by 90 or 180 degrees.
 */
export function locateNumber(
  text: string,
  center: Point,
  /** How the corners lie, like `Frame.orientation`. */
  orientation: Frame['orientation'],
  corners: Point[] = [],
): NumberPosition | null {
  'worklet';
  if (corners.length !== 4) return null;
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  // Half of the way from the middle of the left end to the middle of the right end.
  let x = (topRight.x + bottomRight.x - topLeft.x - bottomLeft.x) / 4;
  let y = (topRight.y + bottomRight.y - topLeft.y - bottomLeft.y) / 4;
  // The opposite of `toFrame` in `readStarArea.ts`.
  if (orientation === 'down') [x, y] = [-x, -y];
  if (orientation === 'left') [x, y] = [-y, x];
  if (orientation === 'right') [x, y] = [y, -x];
  return {
    text,
    left: { x: center.x - x, y: center.y - y },
    right: { x: center.x + x, y: center.y + y },
  };
}
