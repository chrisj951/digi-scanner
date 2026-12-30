import type { NumberPosition } from './readStarArea.ts';

type Point = { x: number; y: number };

/**
 * Finds the ends of a card number from its center in upright pixels and its corners, which start at
 * the top left of the text. On Android, the corners are not upright but lie like the camera sensor,
 * unlike the center. So they only tell the length and the tilt, and are turned by 90 degrees until
 * the text runs to the right.
 */
export function locateNumber(
  text: string,
  center: Point,
  corners: Point[] = [],
): NumberPosition | null {
  'worklet';
  if (corners.length !== 4) return null;
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  // Half of the way from the middle of the left end to the middle of the right end.
  let x = (topRight.x + bottomRight.x - topLeft.x - bottomLeft.x) / 4;
  let y = (topRight.y + bottomRight.y - topLeft.y - bottomLeft.y) / 4;
  if (Math.abs(y) > Math.abs(x)) [x, y] = [-y, x];
  if (x < 0) [x, y] = [-x, -y];
  return {
    text,
    left: { x: center.x - x, y: center.y - y },
    right: { x: center.x + x, y: center.y + y },
  };
}
