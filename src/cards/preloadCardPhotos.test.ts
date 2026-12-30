import { Image, Platform } from 'react-native';

import { officialPhotos } from './officialPhotos';
import { cardPhotoUrls } from './photoSources';
import { findLoadedPhoto, loadCardPhoto, preloadCardPhotos } from './preloadCardPhotos';
import { PHOTO_SOURCES } from './sourceOrder';

PHOTO_SOURCES.splice(0, Infinity, officialPhotos); // Tests add a second one where they need it.
const cardPhotoUrl = (photoId: string) => cardPhotoUrls(photoId)[0];
const downloaded = (url: string) => ({ url, wasCached: false });
let finish: { resolve: (loaded: boolean) => void; reject: (error: Error) => void }[];
const prefetch = jest.spyOn(Image, 'prefetch');

beforeEach(() => {
  jest.useFakeTimers();
  finish = [];
  prefetch
    .mockReset()
    .mockImplementation(() => new Promise((resolve, reject) => finish.push({ resolve, reject })));
});
afterEach(() => jest.useRealTimers());

const wait = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const loaded = () => prefetch.mock.calls.map(([url]) => url);

test('loads each image once, a few at a time', async () => {
  const numbers = ['A-01', 'A-02', 'A-03', 'A-04', 'A-05', 'A-06'];
  preloadCardPhotos([...numbers, 'A-01']);
  preloadCardPhotos(numbers);
  expect(loaded()).toEqual(numbers.slice(0, 4).map(cardPhotoUrl));

  finish[1].resolve(true);
  await wait();
  expect(loaded()).toEqual(numbers.slice(0, 5).map(cardPhotoUrl));

  for (const index of [0, 2, 3, 4]) finish[index].resolve(true);
  await wait();
  finish[5].resolve(true);
  await wait();
  preloadCardPhotos(numbers);
  expect(loaded()).toEqual(numbers.map(cardPhotoUrl));
});

test('copies of a card share one download, also once it is loaded', async () => {
  preloadCardPhotos(['B-01']);
  const copies = [1, 2, 3, 4].map(() => loadCardPhoto('B-01'));
  finish[0].resolve(true);
  expect(await Promise.all(copies)).toEqual(Array(4).fill(downloaded(cardPhotoUrl('B-01'))));
  expect(await loadCardPhoto('B-01')).toEqual(downloaded(cardPhotoUrl('B-01')));
  expect(findLoadedPhoto('B-01')).toEqual(downloaded(cardPhotoUrl('B-01')));
  expect(prefetch).toHaveBeenCalledTimes(1);
});

test('loads images on screen before those that are preloaded', async () => {
  preloadCardPhotos(['C-01', 'C-02', 'C-03', 'C-04', 'C-05', 'C-06']);
  void loadCardPhoto('C-06');
  finish[0].resolve(true);
  await wait();
  expect(loaded().at(-1)).toBe(cardPhotoUrl('C-06'));
  for (const index of [1, 2, 3, 4]) finish[index].resolve(true);
  await wait();
  finish[5].resolve(true);
  await wait();
});

test('tries again after a failure, without holding up other images', async () => {
  const photo = loadCardPhoto('D-01');
  finish[0].reject(new Error('Too many requests'));
  await wait();
  preloadCardPhotos(['D-02']);
  finish[1].resolve(true);
  await wait(2_000);
  expect(loaded()).toEqual(['D-01', 'D-02', 'D-01'].map(cardPhotoUrl));
  finish[2].resolve(true);
  expect(await photo).toEqual(downloaded(cardPhotoUrl('D-01')));
});

describe('with a second source', () => {
  const second = (photoId: string) => `https://second.test/${photoId}`;
  const prepare = jest.fn();
  beforeEach(() => {
    prepare.mockReset().mockResolvedValue(undefined);
    prefetch.mockImplementation(async (url) => {
      if (!url.startsWith('https://second.test/')) throw new Error('Not found');
      return true;
    });
    PHOTO_SOURCES.push({
      prepare,
      urlOf: (photoId) => (photoId.startsWith('None') ? null : second(photoId)),
      findArts: async () => [],
    });
  });
  afterEach(() => void PHOTO_SOURCES.pop());
  const fromSecond = () => loaded().filter((url) => url.startsWith('https://second.test/'));

  test('falls back to it, and tells which one had the image', async () => {
    const photo = loadCardPhoto('F-01');
    await wait();
    expect(await photo).toEqual(downloaded(second('F-01')));
    expect(loaded()).toEqual([cardPhotoUrl('F-01'), second('F-01')]);
  });

  test('asks it for nothing that it does not have', async () => {
    const photo = loadCardPhoto('None-01');
    await wait(12_000);
    expect(await photo).toBeNull();
    expect(fromSecond()).toEqual([]);
  });

  test('goes on when it can not be reached', async () => {
    prepare.mockRejectedValue(new Error('Offline'));
    const photo = loadCardPhoto('I-01');
    await wait(12_000);
    expect(await photo).toBeNull();
    expect(fromSecond()).toEqual([]);
  });
});

describe('on Android', () => {
  const queryCache = jest.spyOn(Image, 'queryCache');
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
    queryCache.mockReset();
  });
  afterEach(() => void jest.replaceProperty(Platform, 'OS', 'ios'));

  test('images in the cache do not wait for downloads, and are looked up at once', async () => {
    const inCache = ['G-05', 'G-06'];
    queryCache.mockResolvedValue(
      Object.fromEntries(inCache.map((id) => [cardPhotoUrl(id), 'disk' as const])),
    );
    preloadCardPhotos(['G-01', 'G-02', 'G-03', 'G-04', ...inCache]);
    expect(findLoadedPhoto('G-06')).toBeUndefined();
    await wait();
    for (const id of inCache) {
      expect(findLoadedPhoto(id)).toEqual({ url: cardPhotoUrl(id), wasCached: true });
    }
    expect(queryCache).toHaveBeenCalledTimes(1);
    expect(loaded()).toEqual(['G-01', 'G-02', 'G-03', 'G-04'].map(cardPhotoUrl));
    finish.forEach(({ resolve }) => resolve(true));
    await wait();
  });

  test('shows a worse image from the cache while better ones are tried', async () => {
    const better = (photoId: string) => `https://better.test/${photoId}`;
    PHOTO_SOURCES.unshift({ urlOf: better, findArts: async () => [] });
    queryCache.mockResolvedValue({ [cardPhotoUrls('K-01')[1]]: 'disk' });
    preloadCardPhotos(['K-01', 'K-02']);
    await wait();
    expect(findLoadedPhoto('K-01')).toEqual({ url: cardPhotoUrls('K-01')[1], wasCached: true });
    expect(loaded()).toEqual([better('K-02'), better('K-01')]);
    finish.forEach(({ resolve }) => resolve(true));
    await wait();
    expect(findLoadedPhoto('K-01')).toEqual(downloaded(better('K-01')));
    PHOTO_SOURCES.shift();
  });

  test('leaves out images that started loading in the meantime', async () => {
    let answer: (cached: Record<string, 'disk'>) => void = () => {};
    queryCache.mockResolvedValueOnce({});
    preloadCardPhotos(['H-01']);
    await wait();
    queryCache.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    preloadCardPhotos(['H-02']);
    finish[0].resolve(true);
    await wait();
    expect(loaded()).toEqual(['H-01', 'H-02'].map(cardPhotoUrl));
    answer({ [cardPhotoUrl('H-02')]: 'disk' });
    await wait();
    expect(findLoadedPhoto('H-02')).toBeUndefined();
    finish[1].resolve(true);
    await wait();
    expect(findLoadedPhoto('H-02')).toEqual(downloaded(cardPhotoUrl('H-02')));
  });

  test('downloads images if the cache can not be read', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    queryCache.mockRejectedValue(new Error('Broken'));
    preloadCardPhotos(['J-01']);
    await wait();
    expect(loaded()).toEqual([cardPhotoUrl('J-01')]);
    finish[0].resolve(true);
    await wait();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

test('gives up after a few failures, until the image is asked for again', async () => {
  const photo = loadCardPhoto('E-01');
  for (const index of [0, 1, 2]) {
    finish[index].reject(new Error('Offline'));
    await wait(10_000);
  }
  expect(await photo).toBeNull();
  expect(prefetch).toHaveBeenCalledTimes(3);
  void loadCardPhoto('E-01');
  expect(prefetch).toHaveBeenCalledTimes(4);
  finish[3].resolve(true);
  await wait();
});
