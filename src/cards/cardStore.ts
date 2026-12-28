import { File, Paths } from 'expo-file-system';

import type { Card, CardSource } from './types.ts';

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type StoredCards = { savedAt: number; cards: Card[] };

function cacheFile(): File {
  return new File(Paths.document, 'card-list.json');
}

async function readCache(): Promise<StoredCards | null> {
  try {
    const file = cacheFile();
    if (!file.exists) return null;
    const stored: StoredCards = JSON.parse(await file.text());
    return Array.isArray(stored.cards) && stored.cards.length > 0 ? stored : null;
  } catch {
    return null; // An unreadable cache is replaced by the next download.
  }
}

/**
 * Loads the card list, downloading it only when there is no recent copy on the
 * device. An outdated copy is still used if the download fails.
 */
export async function loadCards(source: CardSource): Promise<Card[]> {
  const cached = await readCache();
  if (cached && Date.now() - cached.savedAt < MAX_AGE_MS) return cached.cards;

  let cards: Card[];
  try {
    cards = await source.fetchCards();
  } catch (error) {
    if (cached) return cached.cards;
    throw error;
  }

  try {
    const stored: StoredCards = { savedAt: Date.now(), cards };
    await cacheFile().write(JSON.stringify(stored));
  } catch (error) {
    console.warn('Could not save the card list for offline use', error);
  }
  return cards;
}
