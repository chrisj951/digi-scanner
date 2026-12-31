import { artPhotoId } from '../cards/cardPhoto.ts';
import type { ProductList } from './cardProducts.ts';
import { MIN_PRICE_TO_COMPARE } from './matchByName.ts';
import type { Prices } from './types.ts';

/**
 * Turns the prices of products into those of arts.
 *
 * An art that is no product of its own was left out by the rules in `matchByName.ts`, as it costs
 * about the same as the cheapest one. So the lowest price of the card is assumed for it, unless it
 * may be that of an unclear product that is worth something.
 */
export function priceArts(
  cards: ProductList,
  productPrices: Map<string, number>,
): Required<Omit<Prices, 'day'>> {
  const usd: Record<string, number | null> = {};
  const assumed: Record<string, number> = {};
  for (const [number, products] of Object.entries(cards)) {
    let lowest = Infinity;
    let isUnclear = false;
    for (const [id, art] of Object.entries(products)) {
      const price = productPrices.get(id);
      lowest = Math.min(lowest, price ?? Infinity);
      if (typeof art === 'number') {
        const photoId = artPhotoId(number, art);
        // A few arts were sold several times.
        usd[photoId] = price === undefined ? (usd[photoId] ?? null) : lowerOf(usd[photoId], price);
      } else if (art === '?' && (price === undefined || price >= MIN_PRICE_TO_COMPARE)) {
        isUnclear = true;
      }
    }
    if (!isUnclear && lowest < Infinity) assumed[number] = lowest;
  }
  return { usd, assumed };
}

const lowerOf = (known: number | null | undefined, price: number) =>
  Math.min(known ?? Infinity, price);
