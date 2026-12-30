import { Image } from 'react-native';

import { officialPhotos } from './officialPhotos';
import { cardPhotoUrls } from './photoSources';
import { loadCardPhoto, preloadCardPhotos } from './preloadCardPhotos';
import { PHOTO_SOURCES } from './sourceOrder';

PHOTO_SOURCES.splice(0, Infinity, officialPhotos); // Tests add a second one where they need it.
const cardPhotoUrl = (photoId: string) => cardPhotoUrls(photoId)[0];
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
  expect(await Promise.all(copies)).toEqual(Array(4).fill(cardPhotoUrl('B-01')));
  expect(await loadCardPhoto('B-01')).toBe(cardPhotoUrl('B-01'));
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
  expect(await photo).toBe(cardPhotoUrl('D-01'));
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
    expect(await photo).toBe(second('F-01'));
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
