import oneStarPhotos from './oneStarPhotos.json';
import spPhotos from './spPhotos.json';
import type { Card } from './types.ts';

/** Width divided by height of the images. */
export const CARD_PHOTO_ASPECT_RATIO = 430 / 600;

/** What the official card list calls the image of a card's art, such as "BT17-102_P1". */
export function photoIdOf(card: Pick<Card, 'number' | 'stars' | 'art'>): string {
  return artPhotoId(card.number, artOf(card));
}

/** The same for any art of a card, where 0 is the normal one. */
export function artPhotoId(number: string, art: number): string {
  return art === 0 ? number : `${number}_P${art}`;
}

/**
 * Which art a card has, where 0 is the normal one. The official card list has a number for each
 * alternate art, which is the same as its stars for almost all cards.
 * `oneStarPhotos.json` has the others, where the first alternate art is one without a star. Arts
 * with "SP" usually come second, and `spPhotos.json` has those that don't.
 */
export function artOf({ number, stars = 0, art }: Pick<Card, 'number' | 'stars' | 'art'>): number {
  if (art !== undefined) return art;
  if (stars === 'SP') return exceptionOf(spPhotos, number) ?? 2;
  return (stars === 1 && exceptionOf(oneStarPhotos, number)) || stars;
}

function exceptionOf(photos: Record<string, number>, number: string): number | undefined {
  return photos[number];
}

/**
 * Where to load an image of a card from: Bandai's official card list. The
 * newest and some special cards have none there. digimoncard.io has images
 * too, but only lets browsers load them.
 */
export function cardPhotoUrl(photoId: string): string {
  return `https://world.digimoncard.com/images/cardlist/card/${encodeURIComponent(photoId)}.png`;
}
