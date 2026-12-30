import oneStarPhotos from './oneStarPhotos.json';
import type { Card } from './types.ts';

/** Width divided by height of the images. */
export const CARD_PHOTO_ASPECT_RATIO = 430 / 600;

/**
 * What the official card list calls the image of a card's art, such as "BT17-102_P1". Alternate
 * arts have a number of their own there, which is the same as their stars for almost all cards.
 * `oneStarPhotos.json` has the others, where the first alternate art is one without a star.
 */
export function photoIdOf({ number, stars = 0 }: Pick<Card, 'number' | 'stars'>): string {
  if (stars === 0) return number;
  const exceptions: Record<string, number | undefined> = oneStarPhotos;
  return `${number}_P${(stars === 1 && exceptions[number]) || stars}`;
}

/**
 * Where to load an image of a card from: Bandai's official card list. The
 * newest and some special cards have none there. digimoncard.io has images
 * too, but only lets browsers load them.
 */
export function cardPhotoUrl(photoId: string): string {
  return `https://world.digimoncard.com/images/cardlist/card/${encodeURIComponent(photoId)}.png`;
}
