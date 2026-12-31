import type { Card } from '../cards/types.ts';
import { assumePrice } from './assumePrice.ts';
import type { Prices } from './types.ts';

/**
 * What cards are worth together in US dollars, and those that have no price and are left out.
 * This is an estimate, as the scanner can't see stamps or the condition of a card.
 */
export function estimateValue<T extends { card: Card }>(
  prices: Prices,
  scans: T[],
): { value: number; unpriced: T[] } {
  let value = 0;
  const unpriced: T[] = [];
  for (const scan of scans) {
    const price = assumePrice(prices, scan.card);
    if (price === undefined) unpriced.push(scan);
    else value += price;
  }
  return { value, unpriced };
}
