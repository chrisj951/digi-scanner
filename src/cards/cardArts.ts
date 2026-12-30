import { alternatePhotoId, cardPhotoUrl } from './cardPhoto.ts';

/** How many arts to ask for at once. Few cards have more alternate arts than this. */
const BATCH = 4;
/** Only keeps this from asking forever. In December 2026, cards had up to about 8. */
const MAX_ALTERNATE_ARTS = 40;

/** How many alternate arts cards have, of those looked up since the app was started. */
const artCounts = new Map<string, number>();

/**
 * The images of all arts of a card, the normal one first. No list has them, but the alternate arts
 * are numbered without gaps, so this asks for one after another until there is none. Without a
 * connection, it returns those found so far, and looks again the next time.
 */
export async function findPhotoIds(number: string): Promise<string[]> {
  let count = artCounts.get(number) ?? 0;
  if (!artCounts.has(number)) {
    try {
      count = await countAlternateArts(number);
      artCounts.set(number, count);
    } catch {
      // Offline, or the server is busy.
    }
  }
  return [number, ...alternatePhotoIds(number, 1, count)];
}

async function countAlternateArts(number: string): Promise<number> {
  for (let count = 0; count < MAX_ALTERNATE_ARTS; count += BATCH) {
    const exist = await Promise.all(alternatePhotoIds(number, count + 1, BATCH).map(hasPhoto));
    const missing = exist.indexOf(false);
    if (missing !== -1) return count + missing;
  }
  return MAX_ALTERNATE_ARTS;
}

function alternatePhotoIds(number: string, first: number, count: number): string[] {
  return Array.from({ length: count }, (_, index) => alternatePhotoId(number, first + index));
}

async function hasPhoto(photoId: string): Promise<boolean> {
  const { ok, status } = await fetch(cardPhotoUrl(photoId), { method: 'HEAD' });
  if (!ok && status !== 404) throw new Error(`Could not look up an image: ${status}`);
  return ok;
}
