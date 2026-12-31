import { artPhotoId } from '../cards/cardPhoto.ts';
import type { Prices } from './types.ts';

/** The arts of a card that have a price, in order, where 0 is the normal one. */
export function listArtPrices({ usd }: Prices, number: string): { art: number; price: number }[] {
  const prefix = artPhotoId(number, 1).slice(0, -1);
  return (
    Object.entries(usd)
      .filter((entry): entry is [string, number] => entry[1] !== null)
      .filter(([photoId]) => photoId === number || photoId.startsWith(prefix))
      // Nothing is left of the normal one, which counts as 0.
      .map(([photoId, price]) => ({ art: Number(photoId.slice(prefix.length)), price }))
      .sort((a, b) => a.art - b.art)
  );
}
