import type { Card } from '../cards/types.ts';

/** One recognized line of text. Positions and sizes are in camera frame pixels. */
export type TextLine = {
  text: string;
  /** Center of the line. */
  x: number;
  y: number;
  width: number;
  height: number;
};

/** A card number that was recognized, and the line it was found in. */
export type Sighting = { card: Card; line: TextLine };

/** A tiny grayscale version of a camera frame: the brightness (0-255) of each cell. */
export type Thumbnail = number[];
