import type { Card } from '../cards/types.ts';

/** The number of a card with the stars of its art, such as "BT17-102 ★". */
export function formatCardNumber({ number, stars = 0 }: Pick<Card, 'number' | 'stars'>): string {
  return stars > 0 ? `${number} ${'★'.repeat(stars)}` : number;
}
