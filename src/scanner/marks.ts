import type { Stars } from '../cards/types.ts';
import type { Mark } from './AreaReader.ts';
import { countStars } from './countStars.ts';
import { recognizeArt } from './recognizeArt.ts';

/** Equal reads needed to be sure of something. */
const READS_TO_CONFIRM = 2;
/**
 * More are needed to be sure that there are no stars, as a finger may still cover them. Waiting for
 * that isn't noticeable, because a card is shown without stars until then anyway.
 */
const READS_TO_CONFIRM_NO_STARS = 5;

/** How many stars a card has, or that it has "SP", from a `StarArea`. */
export const starMark: Mark<Stars> = {
  read: countStars,
  readsToConfirm: (stars) => (stars === 0 ? READS_TO_CONFIRM_NO_STARS : READS_TO_CONFIRM),
};

/** The arts that look like the card, from an `ArtArea`. */
export const artMark: Mark<number[]> = {
  read: (area, cardNumber) => recognizeArt(cardNumber, area),
  readsToConfirm: () => READS_TO_CONFIRM,
};
