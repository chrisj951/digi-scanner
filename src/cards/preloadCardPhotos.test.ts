import { Image } from 'react-native';

import { cardPhotoUrl } from './cardPhoto';
import { loadCardPhoto, preloadCardPhotos } from './preloadCardPhotos';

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

test('loads each picture once, a few at a time', async () => {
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
  expect(await Promise.all(copies)).toEqual([true, true, true, true]);
  expect(await loadCardPhoto('B-01')).toBe(true);
  expect(prefetch).toHaveBeenCalledTimes(1);
});

test('loads pictures on screen before those that are preloaded', async () => {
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

test('tries again after a failure, without holding up other pictures', async () => {
  const photo = loadCardPhoto('D-01');
  finish[0].reject(new Error('Too many requests'));
  await wait();
  preloadCardPhotos(['D-02']);
  finish[1].resolve(true);
  await wait(2_000);
  expect(loaded()).toEqual(['D-01', 'D-02', 'D-01'].map(cardPhotoUrl));
  finish[2].resolve(true);
  expect(await photo).toBe(true);
});

test('gives up after a few failures, until the picture is asked for again', async () => {
  const photo = loadCardPhoto('E-01');
  for (const index of [0, 1, 2]) {
    finish[index].reject(new Error('Offline'));
    await wait(10_000);
  }
  expect(await photo).toBe(false);
  expect(prefetch).toHaveBeenCalledTimes(3);
  void loadCardPhoto('E-01');
  expect(prefetch).toHaveBeenCalledTimes(4);
  finish[3].resolve(true);
  await wait();
});
