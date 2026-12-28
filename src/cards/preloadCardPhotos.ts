import { Image } from 'react-native';

import { cardPhotoUrl } from './cardPhoto.ts';

/** Keeps a big collection from sending hundreds of requests at once. */
const MAX_PARALLEL = 4;

/** Cards whose picture is waiting, loading or loaded since the app was started. */
const requested = new Set<string>();
const waiting: string[] = [];
let loading = 0;

/**
 * Downloads pictures in the background to the cache that `Image` reads from.
 * Pictures that are already in there are not downloaded again. Those that fail
 * are tried again the next time they are asked for.
 */
export function preloadCardPhotos(cardNumbers: string[]): void {
  for (const number of cardNumbers) {
    if (requested.has(number)) continue;
    requested.add(number);
    waiting.push(number);
  }
  while (loading < MAX_PARALLEL && waiting.length > 0) void loadNext(waiting.shift()!);
}

async function loadNext(cardNumber: string): Promise<void> {
  loading++;
  try {
    await Image.prefetch(cardPhotoUrl(cardNumber));
  } catch {
    requested.delete(cardNumber); // Offline, or there is no picture of this card.
  }
  loading--;
  preloadCardPhotos([]);
}
