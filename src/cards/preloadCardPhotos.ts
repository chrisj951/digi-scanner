import { Image, Platform } from 'react-native';

import { cardPhotoUrls } from './photoSources.ts';
import { PHOTO_SOURCES } from './sourceOrder.ts';

/** Keeps a big collection from sending hundreds of requests at once. */
const MAX_PARALLEL = 4;
/** How long to wait before each new attempt, as the server may refuse when it is busy. */
const RETRY_DELAYS_MS = [2_000, 10_000];

/** An image that `Image` can show right away. */
export type LoadedPhoto = {
  url: string;
  /** False if it was downloaded just now, or if that is not known. */
  wasCached: boolean;
};
type Download = {
  photoId: string;
  finish: (photo: LoadedPhoto | null) => void;
  failures: number;
};

/** Images that are waiting, loading or loaded since the app was started. */
const photos = new Map<string, Promise<LoadedPhoto | null>>();
const loadedPhotos = new Map<string, LoadedPhoto>();
let waiting: Download[] = [];
/** Those of the waiting ones that may be in the cache already. */
let unchecked: Download[] = [];
let loading = 0;

/**
 * Downloads an image to the cache that `Image` reads from, unless it is already in there. All
 * copies of a card share one download. Resolves to the image to show, or null if there is none. One that failed is tried again the next time it is asked for.
 */
export function loadCardPhoto(photoId: string): Promise<LoadedPhoto | null> {
  // This image is on screen, so it goes before those that are preloaded.
  const isNext = (download: Download) => download.photoId === photoId;
  waiting = [...waiting.filter(isNext), ...waiting.filter((other) => !isNext(other))];
  return request(photoId);
}

/** The image, if it was loaded since the app was started. */
export function findLoadedPhoto(photoId: string): LoadedPhoto | undefined {
  return loadedPhotos.get(photoId);
}

/** Downloads images in the background, so that they are there once they are shown. */
export function preloadCardPhotos(photoIds: string[]): void {
  for (const photoId of photoIds) void request(photoId);
}

function request(photoId: string): Promise<LoadedPhoto | null> {
  let photo = photos.get(photoId);
  if (!photo) {
    photo = new Promise((finish) => add({ photoId, finish, failures: 0 }));
    photos.set(photoId, photo);
  }
  return photo;
}

function add(item: Download): void {
  waiting.push(item);
  // On iOS, the cache also has answers that an image is missing. On Windows, it can't be asked.
  if (Platform.OS !== 'android') startWaiting();
  else if (unchecked.push(item) === 1) void finishCached();
}

/**
 * Finishes images that are in the cache, so that they don't wait for downloads. All that are
 * requested at the same time are looked up at once. If only a worse source is in the cache, such as
 * a preview of a card that may be released by now, that is shown while the better ones are tried.
 */
async function finishCached(): Promise<void> {
  await Promise.allSettled(PHOTO_SOURCES.map((source) => source.prepare?.()));
  const items = unchecked.map((item) => ({ item, urls: cardPhotoUrls(item.photoId) }));
  unchecked = [];
  try {
    const cached = await Image.queryCache(items.flatMap(({ urls }) => urls));
    for (const { item, urls } of items) {
      const url = urls.find((candidate) => cached[candidate]);
      if (!url || !waiting.includes(item)) continue;
      waiting = waiting.filter((other) => other !== item);
      if (url !== urls[0]) waiting.push(item);
      finishWith(item, { url, wasCached: true });
    }
  } catch (error) {
    console.warn('Could not look for images in the cache', error);
  }
  startWaiting();
}

function finishWith(item: Download, photo: LoadedPhoto): void {
  loadedPhotos.set(item.photoId, photo);
  item.finish(photo);
}

function startWaiting(): void {
  while (loading < MAX_PARALLEL && waiting.length > 0) void download(waiting.shift()!);
}

async function download(item: Download): Promise<void> {
  loading++;
  const url = await prefetchFirst(item.photoId);
  if (url) {
    finishWith(item, { url, wasCached: false });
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
