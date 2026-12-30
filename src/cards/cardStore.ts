import { documentFile } from '../platform/documentFile.ts';
import type { CardSource, ListedCard } from './types.ts';

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** Raise this when the list gets other cards or details, so that it is downloaded again. */
const VERSION = 5;

/** Lists without a version have no card details. */
export type StoredCards = { version?: number; savedAt: number; cards: ListedCard[] };

const cacheFile = () => documentFile('card-list.json');

/** The copy on the device, or null if there is no usable one. */
export async function readSavedCards(): Promise<StoredCards | null> {
  try {
    const file = cacheFile();
    if (!file.exists) return null;
    const stored: StoredCards = JSON.parse(await file.text());
    return Array.isArray(stored.cards) && stored.cards.length > 0 ? stored : null;
  } catch {
    return null; // An unreadable cache is replaced by the next download.
  }
}

async function saveCards(cards: ListedCard[]): Promise<StoredCards> {
  const stored: StoredCards = { version: VERSION, savedAt: Date.now(), cards };
  await cacheFile().write(JSON.stringify(stored));
  return stored;
}

const refreshListeners = new Set<() => void>();

/** Calls the listener after each refresh, for screens that stay open. Returns how to stop that. */
export function onCardsRefreshed(listener: () => void): () => void {
  refreshListeners.add(listener);
  return () => void refreshListeners.delete(listener);
}

let refreshing: Promise<StoredCards> | undefined;

/**
 * Downloads the card list now. If that fails, the copy on the device stays. Screens that ask at the
 * same time share one download.
 */
export function refreshCards(source: CardSource): Promise<StoredCards> {
  refreshing ??= downloadAndSave(source).finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

async function downloadAndSave(source: CardSource): Promise<StoredCards> {
  const stored = await saveCards(await fetchCards(source, await readSavedCards()));
  refreshListeners.forEach((listener) => listener());
  return stored;
}

/** Saved cards of an older version may lack details, so they are no replacement for a source. */
function fetchCards(source: CardSource, saved: StoredCards | null): Promise<ListedCard[]> {
  return source.fetchCards(saved?.version === VERSION ? saved.cards : []);
}

/**
 * Loads the card list, from the device if possible. An outdated copy is refreshed in the
 * background, which `onCardsRefreshed` tells about. One of an older version is only used if the
 * download fails.
 */
export async function loadCards(source: CardSource): Promise<ListedCard[]> {
  const saved = await readSavedCards();
  if (saved?.version === VERSION) {
    if (Date.now() - saved.savedAt >= MAX_AGE_MS) {
      refreshCards(source).catch((error) => console.warn('Could not update the card list', error));
    }
    return saved.cards;
  }

  let cards: ListedCard[];
  try {
    cards = await fetchCards(source, saved);
  } catch (error) {
    if (saved) return saved.cards;
    throw error;
  }

  try {
    await saveCards(cards);
  } catch (error) {
    console.warn('Could not save the card list for offline use', error);
  }
  return cards;
}
