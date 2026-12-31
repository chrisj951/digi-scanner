import savedUnclearCards from '../cards/tcgplayerUnclearCards.json' with { type: 'json' };
import { artOf, photoIdOf } from '../cards/cardPhoto.ts';
import { findTcgplayerArtName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { listArtPrices } from './listArtPrices.ts';
import type { Prices } from './types.ts';

const unclearCards = new Set<string>(savedUnclearCards);

/**
 * The price of the art that a card has, or undefined if there is none.
 *
 * An art that is no product of its own on TCGplayer was left out by the rules in `matchByName.ts`,
 * as it costs about the same as the cheapest one. So it gets the lowest price of the card, unless
 * the art may be that of an unclear product, which can be worth far more.
 */
export function assumePrice(prices: Prices, card: Card): number | undefined {
  const known = prices.usd[photoIdOf(card)];
  if (known !== undefined) return known;
  // Only arts with a product have a name. This one was not sold lately, so nobody knows its price.
  if (findTcgplayerArtName(card.number, artOf(card))) return undefined;
  if (unclearCards.has(card.number)) return undefined;
  const others = listArtPrices(prices, card.number).map(({ price }) => price);
  return others.length > 0 ? Math.min(...others) : undefined;
}
