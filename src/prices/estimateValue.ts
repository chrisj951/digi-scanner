import type { Card } from '../cards/types.ts';
import { assumePrice } from './assumePrice.ts';
import type { Prices } from './types.ts';

/**
 * What cards are worth together in US dollars, and how many of them have no price and are left
 * out. This is an estimate, as the scanner can't see stamps or the condition of a card.
 */
export function estimateValue(
  prices: Prices,
  cards: Card[],
): { value: number; unpricedCount: number } {
  const known = cards.flatMap((card) => assumePrice(prices, card) ?? []);
  return {
    value: known.reduce((sum, price) => sum + price, 0),
    unpricedCount: cards.length - known.length,
  };
}
