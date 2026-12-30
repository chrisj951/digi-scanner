import { findArts } from './cardArts';
import { officialPhotos } from './officialPhotos';
import { cardPhotoUrls } from './photoSources';
import { PHOTO_SOURCES } from './sourceOrder';

PHOTO_SOURCES.splice(0, Infinity, officialPhotos); // Tests add a second one where they need it.
const cardPhotoUrl = (photoId: string) => cardPhotoUrls(photoId)[0];
const originalFetch = globalThis.fetch;
const fetchMock = jest.fn();

const hasArts = (...photoIds: string[]) =>
  fetchMock.mockImplementation(async (url: string) =>
    photoIds.map(cardPhotoUrl).includes(url)
      ? { ok: true, status: 200 }
      : { ok: false, status: 404 },
  );

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
});

test('finds the normal and all alternate arts, and remembers them', async () => {
  hasArts('A-01_P1', 'A-01_P2', 'A-01_P3', 'A-01_P4', 'A-01_P5');
  expect(await findArts('A-01')).toEqual([0, 1, 2, 3, 4, 5]);
  expect(fetchMock).toHaveBeenCalledWith(cardPhotoUrl('A-01_P1'), { method: 'HEAD' });
  fetchMock.mockClear();
  expect(await findArts('A-01')).toEqual([0, 1, 2, 3, 4, 5]);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('skips numbers that are missing in between', async () => {
  hasArts(...[1, 2, 4, 5, 6, 7].map((art) => `P-035_P${art}`));
  expect(await findArts('P-035')).toEqual([0, 1, 2, 4, 5, 6, 7]);
});

test('finds only the normal art of a card without others', async () => {
  hasArts();
  expect(await findArts('A-02')).toEqual([0]);
});

test.each([
  ['offline', () => fetchMock.mockRejectedValue(new Error('Offline'))],
  ['refused', () => fetchMock.mockResolvedValue({ ok: false, status: 503 })],
])('looks again the next time after it was %s', async (reason, fail) => {
  fail();
  expect(await findArts(reason)).toEqual([0]);
  hasArts(`${reason}_P1`);
  expect(await findArts(reason)).toEqual([0, 1]);
});

describe('with a second source', () => {
  const findInSecond = jest.fn();
  beforeEach(() => {
    findInSecond.mockReset();
    PHOTO_SOURCES.push({ urlOf: () => null, findArts: findInSecond });
  });
  afterEach(() => void PHOTO_SOURCES.pop());

  test('combines the arts of both', async () => {
    hasArts('A-06', 'A-06_P1');
    findInSecond.mockResolvedValue([0, 2]);
    expect(await findArts('A-06')).toEqual([0, 1, 2]);
  });

  test('finds arts that only that one has', async () => {
    hasArts();
    findInSecond.mockResolvedValue([0, 1]);
    expect(await findArts('A-04')).toEqual([0, 1]);
  });

  test('looks again the next time if it could not be asked', async () => {
    hasArts('A-05_P2');
    findInSecond.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue([0, 1]);
    expect(await findArts('A-05')).toEqual([0, 2]);
    expect(await findArts('A-05')).toEqual([0, 1, 2]);
  });
});

test('stops if the server claims to have every image', async () => {
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
  expect(await findArts('A-03')).toHaveLength(41);
});
