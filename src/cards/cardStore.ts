import { File, Paths } from 'expo-file-system';

import type { CardSource, ListedCard } from './types.ts';

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** Raise this when cards get more or different details, so that they are downloaded again. */
const VERSION = 3;

/** Lists without a version have no card details. */
export type StoredCards = { version?: number; savedAt: number; cards: ListedCard[] };

function cacheFile(): File {
  return new File(Paths.document, 'card-list.json');
}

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

/** Downloads the card list now. If that fails, the copy on the device stays. */
export async function refreshCards(source: CardSource): Promise<StoredCards> {
  const stored = await saveCards(await source.fetchCards());
  refreshListeners.forEach((listener) => listener());
  return stored;
}

/**
 * Loads the card list, downloading it only when there is no recent copy on the
 * device. An outdated copy is still used if the download fails.
 */
export async function loadCards(source: CardSource): Promise<ListedCard[]> {
  const cached = await readSavedCards();
  const isCurrent = cached?.version === VERSION && Date.now() - cached.savedAt < MAX_AGE_MS;
  if (isCurrent) return cached.cards;

  let cards: ListedCard[];
  try {
    cards = await source.fetchCards();
  } catch (error) {
    if (cached) return cached.cards;
    throw error;
  }

  try {
    await saveCards(cards);
  } catch (error) {
    console.warn('Could not save the card list for offline use', error);
  }
  return cards;
}
