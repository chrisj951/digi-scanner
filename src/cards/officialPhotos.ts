import { artPhotoId } from './cardPhoto.ts';
import type { PhotoSource } from './photoSources.ts';

/** How many arts to ask for at once. Few cards have more alternate arts than this. */
const BATCH = 4;
/** Only keeps this from asking forever. In December 2026, cards had up to about 8. */
const MAX_ALTERNATE_ARTS = 40;

/**
 * Bandai's official card list. It gets the images of a set on the day of its release.
 * digimoncard.io has them sooner, but its API rules forbid loading images from its server.
 */
export const officialPhotos = {
  urlOf: (photoId: string) =>
    `https://world.digimoncard.com/images/cardlist/card/${encodeURIComponent(photoId)}.png`,

  /**
   * No list has the arts, so this asks for one after another. A few numbers are missing, such as
   * the third alternate art of P-035, so it only stops once several in a row are.
   */
  async findArts(number) {
    const [hasNormalArt, alternateArts] = await Promise.all([
      hasPhoto(number),
      findAlternateArts(number),
    ]);
    return hasNormalArt ? [0, ...alternateArts] : alternateArts;
  },
} satisfies PhotoSource;

async function findAlternateArts(number: string): Promise<number[]> {
  const found: number[] = [];
  for (let first = 1; first <= MAX_ALTERNATE_ARTS; first += BATCH) {
    const arts = Array.from({ length: BATCH }, (_, index) => first + index);
    const exist = await Promise.all(arts.map((art) => hasPhoto(artPhotoId(number, art))));
    if (!exist.includes(true)) break;
    found.push(...arts.filter((_, index) => exist[index]));
  }
  return found;
}

async function hasPhoto(photoId: string): Promise<boolean> {
  const { ok, status } = await fetch(officialPhotos.urlOf(photoId), { method: 'HEAD' });
  if (!ok && status !== 404) throw new Error(`Could not look up an image: ${status}`);
  return ok;
}
