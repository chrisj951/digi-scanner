import { Image } from 'react-native';

import { PHOTO_SOURCES } from './photoSources.ts';

/** Keeps a big collection from sending hundreds of requests at once. */
const MAX_PARALLEL = 4;
/** How long to wait before each new attempt, as the server may refuse when it is busy. */
const RETRY_DELAYS_MS = [2_000, 10_000];

type Download = { photoId: string; finish: (url: string | null) => void; failures: number };

/** Images that are waiting, loading or loaded since the app was started. */
const photos = new Map<string, Promise<string | null>>();
let waiting: Download[] = [];
let loading = 0;

/**
 * Downloads an image to the cache that `Image` reads from, unless it is already in there. All
 * copies of a card share one download. Resolves to the URL of the image to show, or null if
 * there is none. One that failed is tried again the next time it is asked for.
 */
export function loadCardPhoto(photoId: string): Promise<string | null> {
  // This image is on screen, so it goes before those that are preloaded.
  const isNext = (download: Download) => download.photoId === photoId;
  waiting = [...waiting.filter(isNext), ...waiting.filter((other) => !isNext(other))];
  return request(photoId);
}

/** Downloads images in the background, so that they are there once they are shown. */
export function preloadCardPhotos(photoIds: string[]): void {
  for (const photoId of photoIds) void request(photoId);
}

function request(photoId: string): Promise<string | null> {
  let photo = photos.get(photoId);
  if (!photo) {
    photo = new Promise((finish) => waiting.push({ photoId, finish, failures: 0 }));
    photos.set(photoId, photo);
    startWaiting();
  }
  return photo;
}

function startWaiting(): void {
  while (loading < MAX_PARALLEL && waiting.length > 0) void download(waiting.shift()!);
}

async function download(item: Download): Promise<void> {
  loading++;
  const url = await prefetchFirst(item.photoId);
  if (url) {
    item.finish(url);
  } else {
    const delay = RETRY_DELAYS_MS[item.failures++];
    if (delay === undefined) {
      photos.delete(item.photoId);
      item.finish(null);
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

/** Downloads the image from the first source that has it, and returns the URL that worked. */
async function prefetchFirst(photoId: string): Promise<string | null> {
  for (const source of PHOTO_SOURCES) {
    try {
      if (source.prepare) await source.prepare();
      const url = source.urlOf(photoId);
      if (!url) continue;
      await Image.prefetch(url);
      return url;
    } catch {
      // Offline, refused, or this source has no image of the card.
    }
  }
  return null;
}
