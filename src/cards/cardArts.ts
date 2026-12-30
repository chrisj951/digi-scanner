import { documentFile } from '../platform/documentFile.ts';
import { PHOTO_SOURCES } from './sourceOrder.ts';

/** The arts of the cards looked up since the app was started. */
const knownArts = new Map<string, number[]>();

/** The arts of all cards looked up on this device, also before the app was started. */
let savedArts: Promise<Map<string, number[]>> | undefined;
const artsFile = () => documentFile('card-arts.json');

async function readSavedArts(): Promise<Map<string, number[]>> {
  try {
    return new Map(JSON.parse(await artsFile().text()));
  } catch {
    return new Map(); // Nothing is saved yet, or it can't be read. Cards are looked up again.
  }
}

/**
 * The arts found when the card was last looked up, or null if it never was. They can be shown while
 * `findArts` looks for new ones.
 */
export async function findSavedArts(number: string): Promise<number[] | null> {
  const arts = (await (savedArts ??= readSavedArts())).get(number);
  if (!arts) return null;
  // Without this, their images would be looked for in the wrong places, instead of in the cache.
  await Promise.allSettled(PHOTO_SOURCES.map((source) => source.prepare?.()));
  return arts;
}

/**
 * All arts of a card that have an image, starting with 0 for the normal one, which is always
 * there. Without a connection, it returns only what it could find and what was saved, and looks
 * again the next time.
 */
export async function findArts(number: string): Promise<number[]> {
  const known = knownArts.get(number);
  if (known) return known;

  const found = new Set<number>([0]);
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
  const saved = await (savedArts ??= readSavedArts());
  if (!isComplete) saved.get(number)?.forEach((art) => found.add(art));
  const arts = [...found].sort((a, b) => a - b);
  if (isComplete) knownArts.set(number, arts);
  // Only the normal art says nothing if a source could not be asked.
  if (isComplete || arts.length > 1) save(saved, number, arts);
  return arts;
}

function save(saved: Map<string, number[]>, number: string, arts: number[]): void {
  if (saved.get(number)?.join() === arts.join()) return;
  saved.set(number, arts);
  try {
    artsFile().writeSync(JSON.stringify([...saved]));
  } catch (error) {
    console.warn('Could not save the arts of a card', error);
  }
}
