import { findTcgplayerArtName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';

/**
 * The number of a card with the stars of its art, such as "BT17-102 ★" or "BT17-018 SP", or with
 * the art that was picked or recognized if it has no known stars, such as "P-035, alternate art 2".
 */
export function formatCardNumber({
  number,
  stars = 0,
  art,
}: Pick<Card, 'number' | 'stars' | 'art'>): string {
  // The normal art never has stars.
  if (art === 0) return number;
  if (stars === 0) return art ? `${number}, ${nameOfArt(art).toLowerCase()}` : number;
  return `${number} ${stars === 'SP' ? stars : '★'.repeat(stars)}`;
}

/** The name of an art on TCGplayer, or what to call it if that is unknown. */
export function fullNameOfArt(number: string, art: number): string {
  return findTcgplayerArtName(number, art) ?? nameOfArt(art);
}

/** What to call an art, where 0 is the normal one. */
export function nameOfArt(art: number): string {
  return art === 0 ? 'Normal art' : `Alternate art ${art}`;
}
