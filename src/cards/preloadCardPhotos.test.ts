import { Image } from 'react-native';

import { cardPhotoUrl } from './cardPhoto';
import { preloadCardPhotos } from './preloadCardPhotos';

let finish: { resolve: (loaded: boolean) => void; reject: (error: Error) => void }[];
const prefetch = jest.spyOn(Image, 'prefetch');

beforeEach(() => {
  finish = [];
  prefetch
    .mockReset()
    .mockImplementation(() => new Promise((resolve, reject) => finish.push({ resolve, reject })));
});

const settle = () => new Promise<void>((resolve) => setImmediate(() => resolve()));
const loaded = () => prefetch.mock.calls.map(([url]) => url);

test('loads each picture once, a few at a time', async () => {
  const numbers = ['A-01', 'A-02', 'A-03', 'A-04', 'A-05', 'A-06'];
  preloadCardPhotos([...numbers, 'A-01']);
  preloadCardPhotos(numbers);
  expect(loaded()).toEqual(numbers.slice(0, 4).map(cardPhotoUrl));

  finish[1].resolve(true);
  await settle();
  expect(loaded()).toEqual(numbers.slice(0, 5).map(cardPhotoUrl));

  for (const index of [0, 2, 3, 4]) finish[index].resolve(true);
  await settle();
  finish[5].resolve(true);
  await settle();
  preloadCardPhotos(numbers);
  expect(loaded()).toEqual(numbers.map(cardPhotoUrl));
});

test('goes on after a failure, and tries that picture again when asked', async () => {
  preloadCardPhotos(['B-01']);
  finish[0].reject(new Error('Offline'));
  await settle();
  expect(prefetch).toHaveBeenCalledTimes(1);
  preloadCardPhotos(['B-01']);
  expect(loaded()).toEqual([cardPhotoUrl('B-01'), cardPhotoUrl('B-01')]);
});
