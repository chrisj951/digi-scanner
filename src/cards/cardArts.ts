import { PHOTO_SOURCES } from './sourceOrder.ts';

/** The arts of the cards looked up since the app was started. */
const knownArts = new Map<string, number[]>();

/**
 * All arts of a card that have an image, starting with 0 for the normal one, which is always
 * there. Without a connection, it returns only what it could find, and looks again the next time.
 */
export async function findArts(number: string): Promise<number[]> {
  const known = knownArts.get(number);
  if (known) return known;

  const found = new Set<number>();
  let isComplete = true;
  // All of them, as a source can have only some arts of a card.
  for (const source of PHOTO_SOURCES) {
    try {
      for (const art of await source.findArts(number)) found.add(art);
    } catch {
      // Offline, or the server is busy.
      isComplete = false;
    }
  }
  const arts = [...found.add(0)].sort((a, b) => a - b);
  if (isComplete) knownArts.set(number, arts);
  return arts;
}
