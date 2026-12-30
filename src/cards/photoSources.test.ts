import cardServers from '../../desktop/cardServers.json';
import { cardPhotoUrls, type PhotoSource } from './photoSources';
import { PHOTO_SOURCES } from './sourceOrder';

const source = (urlOf: PhotoSource['urlOf']): PhotoSource => ({ urlOf, findArts: async () => [] });
const sources = [...PHOTO_SOURCES];
afterEach(() => PHOTO_SOURCES.splice(0, Infinity, ...sources));

test('has the images of the official card list', () => {
  expect(cardPhotoUrls('BT17-102_P1')).toEqual([
    'https://world.digimoncard.com/images/cardlist/card/BT17-102_P1.png',
  ]);
});

test('lists the sources in order, without those that do not have the image', () => {
  PHOTO_SOURCES.splice(
    0,
    Infinity,
    source((photoId) => `https://a.test/${photoId}`),
    source(() => null),
    source((photoId) => `https://b.test/${photoId}`),
  );
  expect(cardPhotoUrls('A-01')).toEqual(['https://a.test/A-01', 'https://b.test/A-01']);
});

test('uses only servers that the Windows app can reach', () => {
  for (const url of cardPhotoUrls('BT1-010')) expect(cardServers).toContain(new URL(url).origin);
});
