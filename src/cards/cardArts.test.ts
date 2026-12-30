import { findPhotoIds } from './cardArts';
import { cardPhotoUrl } from './cardPhoto';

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
  const arts = ['A-01_P1', 'A-01_P2', 'A-01_P3', 'A-01_P4', 'A-01_P5'];
  hasArts(...arts);
  expect(await findPhotoIds('A-01')).toEqual(['A-01', ...arts]);
  expect(fetchMock).toHaveBeenCalledWith(cardPhotoUrl('A-01_P1'), { method: 'HEAD' });
  fetchMock.mockClear();
  expect(await findPhotoIds('A-01')).toEqual(['A-01', ...arts]);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('finds only the normal art of a card without others', async () => {
  hasArts();
  expect(await findPhotoIds('A-02')).toEqual(['A-02']);
});

test.each([
  ['offline', () => fetchMock.mockRejectedValue(new Error('Offline'))],
  ['refused', () => fetchMock.mockResolvedValue({ ok: false, status: 503 })],
])('looks again the next time after it was %s', async (reason, fail) => {
  fail();
  expect(await findPhotoIds(reason)).toEqual([reason]);
  hasArts(`${reason}_P1`);
  expect(await findPhotoIds(reason)).toEqual([reason, `${reason}_P1`]);
});

test('stops if the server claims to have every image', async () => {
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
  expect(await findPhotoIds('A-03')).toHaveLength(41);
});
