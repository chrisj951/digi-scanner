import { artPhotoId } from './cardPhoto.ts';
import { cardPhotoUrls } from './photoSources.ts';

/** How many arts to ask for at once. Few cards have more alternate arts than this. */
const BATCH = 4;
/** Only keeps this from asking forever. In December 2026, cards had up to about 8. */
const MAX_ALTERNATE_ARTS = 40;

/** The alternate arts of the cards looked up since the app was started. */
const knownArts = new Map<string, number[]>();

/**
 * All arts of a card that have an image, starting with 0 for the normal one. No list has them, so
 * this asks for one after another. A few numbers are missing, such as the third alternate art of
 * P-035, so it only stops once several in a row are. Without a connection, it returns only the
 * normal art, and looks again the next time.
 */
export async function findArts(number: string): Promise<number[]> {
  let alternateArts = knownArts.get(number);
  if (!alternateArts) {
    try {
      alternateArts = await findAlternateArts(number);
      knownArts.set(number, alternateArts);
    } catch {
      // Offline, or the server is busy.
    }
  }
  return [0, ...(alternateArts ?? [])];
}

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

/** Whether any source has the image. Fails if none is known to, but one could not be asked. */
async function hasPhoto(photoId: string): Promise<boolean> {
  let failure: unknown;
  for (const url of cardPhotoUrls(photoId)) {
    try {
      if (await exists(url)) return true;
    } catch (error) {
      failure = error;
    }
  }
  if (failure) throw failure;
  return false;
}

async function exists(url: string): Promise<boolean> {
  const { ok, status } = await fetch(url, { method: 'HEAD' });
  if (!ok && status !== 404) throw new Error(`Could not look up an image: ${status}`);
  return ok;
}
