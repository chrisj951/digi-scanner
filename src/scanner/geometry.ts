import type { TextLine } from './types.ts';

type Point = { x: number; y: number };

/**
 * How far text can move between reads and still be the same text, as a multiple
 * of the card number's height. Ten is about a quarter of a card's width.
 */
const REACH_IN_LINE_HEIGHTS = 10;

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The shorter side is the text height even when the card is sideways. */
export function heightOf(line: TextLine): number {
  return Math.min(line.width, line.height);
}

export function reachOf(numberLine: TextLine): number {
  return heightOf(numberLine) * REACH_IN_LINE_HEIGHTS;
}

export function findNearest(lines: TextLine[], target: Point, reach: number): TextLine | null {
  let nearest: TextLine | null = null;
  let nearestDistance = reach;
  for (const line of lines) {
    const lineDistance = distance(line, target);
    if (lineDistance <= nearestDistance) {
      nearest = line;
      nearestDistance = lineDistance;
    }
  }
  return nearest;
}
