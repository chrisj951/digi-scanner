import type { Card } from '../cards/types.ts';

/**
 * The number of a card with the stars of its art, such as "BT17-102 ★" or "BT17-018 SP", or with
 * the art that was picked by hand, such as "P-035, alternate art 2".
 */
export function formatCardNumber({
  number,
  stars = 0,
  art,
}: Pick<Card, 'number' | 'stars' | 'art'>): string {
  if (art) return `${number}, ${nameOfArt(art).toLowerCase()}`;
  if (stars === 0) return number;
  return `${number} ${stars === 'SP' ? stars : '★'.repeat(stars)}`;
}

/** What to call an art, where 0 is the normal one. */
export function nameOfArt(art: number): string {
  return art === 0 ? 'Normal art' : `Alternate art ${art}`;
}
