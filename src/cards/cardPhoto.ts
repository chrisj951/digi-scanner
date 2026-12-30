import oneStarPhotos from './oneStarPhotos.json';
import spPhotos from './spPhotos.json';
import type { Card } from './types.ts';

/** Width divided by height of the images. */
export const CARD_PHOTO_ASPECT_RATIO = 430 / 600;

/**
 * What the official card list calls the image of a card's art, such as "BT17-102_P1". Alternate
 * arts have a number of their own there, which is the same as their stars for almost all cards.
 * `oneStarPhotos.json` has the others, where the first alternate art is one without a star. Arts
 * with "SP" usually come second, and `spPhotos.json` has those that don't.
 */
export function photoIdOf({ number, stars = 0 }: Pick<Card, 'number' | 'stars'>): string {
  if (stars === 0) return number;
  if (stars === 'SP') return alternatePhotoId(number, exceptionOf(spPhotos, number) ?? 2);
  return alternatePhotoId(number, (stars === 1 && exceptionOf(oneStarPhotos, number)) || stars);
}

/** What the official card list calls the image of an alternate art, counted from 1. */
export function alternatePhotoId(number: string, art: number): string {
  return `${number}_P${art}`;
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
