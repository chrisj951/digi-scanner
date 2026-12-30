import type { Card } from '../cards/types.ts';

/** The number of a card with the stars of its art, such as "BT17-102 ★" or "BT17-018 SP". */
export function formatCardNumber({ number, stars = 0 }: Pick<Card, 'number' | 'stars'>): string {
  if (stars === 0) return number;
  return `${number} ${stars === 'SP' ? stars : '★'.repeat(stars)}`;
}
