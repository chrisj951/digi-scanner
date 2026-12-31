import type { Frame } from 'react-native-vision-camera';

import { type NumberPosition, readArea } from './readArea.ts';

/**
 * A tiny version of the upper part of a card, where its art is: rows of red, green and blue values
 * (0-255), where a cell is as wide as two characters of the card number.
 */
export type ArtArea = Uint8Array;

/**
 * How `readArea` finds it. It reaches past the edges of the card, as the number is small and far
 * away, so that a tiny mistake in its position moves the art a lot.
 */
export const ART_AREA = {
  cellsPerCharacter: 0.5,
  left: -33,
  top: -39,
  width: 37,
  height: 28,
  samples: 2,
};

/** On older cards, the rarity is right next to the number and about as wide as two characters. */
const RARITY_CHARACTERS = 2;

/**
 * Copies the art area from a frame. It is upright, even if the card is tilted. The rarity can be
 * part of the text, as in "P-036S", while the position then includes all of it.
 */
export function readArtArea(frame: Frame, number: NumberPosition, hasRarity: boolean): ArtArea {
  'worklet';
  if (!hasRarity) return readArea(frame, number, ART_AREA);
  const { left, right } = number;
  const text = number.text.replace(/(-[A-Z0-9]{3}).*$/, '$1');
  const share = text.length / (text.length + RARITY_CHARACTERS);
  const end = {
    x: left.x + (right.x - left.x) * share,
    y: left.y + (right.y - left.y) * share,
  };
  return readArea(frame, { text, left, right: end }, ART_AREA);
}
