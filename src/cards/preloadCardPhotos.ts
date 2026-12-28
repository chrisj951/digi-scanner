import { Image } from 'react-native';

import { cardPhotoUrl } from './cardPhoto.ts';

/** Keeps a big collection from sending hundreds of requests at once. */
const MAX_PARALLEL = 4;
/** How long to wait before each new attempt, as the server may refuse when it is busy. */
const RETRY_DELAYS_MS = [2_000, 10_000];

type Download = { cardNumber: string; finish: (isLoaded: boolean) => void; failures: number };

/** Pictures that are waiting, loading or loaded since the app was started. */
const photos = new Map<string, Promise<boolean>>();
let waiting: Download[] = [];
let loading = 0;

/**
 * Downloads a picture to the cache that `Image` reads from, unless it is already in there. All
 * copies of a card share one download. Resolves to whether there is a picture to show. One that
 * failed is tried again the next time it is asked for.
 */
export function loadCardPhoto(cardNumber: string): Promise<boolean> {
  // This picture is on screen, so it goes before those that are preloaded.
  const isNext = (download: Download) => download.cardNumber === cardNumber;
  waiting = [...waiting.filter(isNext), ...waiting.filter((other) => !isNext(other))];
  return request(cardNumber);
}

/** Downloads pictures in the background, so that they are there once they are shown. */
export function preloadCardPhotos(cardNumbers: string[]): void {
  for (const cardNumber of cardNumbers) void request(cardNumber);
}

function request(cardNumber: string): Promise<boolean> {
  let photo = photos.get(cardNumber);
  if (!photo) {
    photo = new Promise((finish) => waiting.push({ cardNumber, finish, failures: 0 }));
    photos.set(cardNumber, photo);
    startWaiting();
  }
  return photo;
}

function startWaiting(): void {
  while (loading < MAX_PARALLEL && waiting.length > 0) void download(waiting.shift()!);
}

async function download(item: Download): Promise<void> {
  loading++;
  try {
    await Image.prefetch(cardPhotoUrl(item.cardNumber));
    item.finish(true);
  } catch {
    // Offline, refused, or there is no picture of this card.
    const delay = RETRY_DELAYS_MS[item.failures++];
    if (delay === undefined) {
      photos.delete(item.cardNumber);
      item.finish(false);
    } else {
      setTimeout(() => {
        waiting.push(item);
        startWaiting();
      }, delay);
    }
  }
  loading--;
  startWaiting();
}
