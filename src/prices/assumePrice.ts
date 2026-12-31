import { photoIdOf } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';
import type { Prices } from './types.ts';

/**
 * The price of the art that a card has, or what `priceArts` assumes for it if the art is no product
 * of its own. Undefined if nobody can tell.
 */
export function assumePrice({ usd, assumed }: Prices, card: Card): number | undefined {
  const known = usd[photoIdOf(card)];
  // Null means that the art is sold, but not lately, so it may be worth more than the others.
  return known === undefined ? assumed?.[card.number] : (known ?? undefined);
}
