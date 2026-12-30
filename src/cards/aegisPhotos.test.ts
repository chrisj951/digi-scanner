import cardServers from '../../desktop/cardServers.json';

const FILES =
  'https://raw.githubusercontent.com/vinicius3333/aegis-digimon-tcg/HEAD/data/card-images';
const originalFetch = globalThis.fetch;
const fetchMock = jest.fn();
let aegisPhotos: typeof import('./aegisPhotos').aegisPhotos;

const hasFiles = (...paths: string[]) =>
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ tree: paths.map((path) => ({ path })) }),
  });

beforeEach(() => {
  jest.useFakeTimers();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
  // The list is kept until the app is closed.
  jest.isolateModules(() => {
    aegisPhotos = jest.requireActual<typeof import('./aegisPhotos')>('./aegisPhotos').aegisPhotos;
  });
});
afterEach(() => jest.useRealTimers());
afterAll(() => {
  globalThis.fetch = originalFetch;
});

test('knows only the English images that are in the list', async () => {
  hasFiles('README.md', 'clean', 'EX14-025-J.webp', 'EX14-024.webp', 'EX14-024_P1.webp');
  expect(aegisPhotos.urlOf('EX14-024')).toBeNull();
  await aegisPhotos.prepare();
  expect(aegisPhotos.urlOf('EX14-024')).toBe(`${FILES}/EX14-024.webp`);
  expect(aegisPhotos.urlOf('EX14-024_P1')).toBe(`${FILES}/EX14-024_P1.webp`);
  expect(aegisPhotos.urlOf('EX14-025')).toBeNull();
});

test('prefers images without "SAMPLE" on them', async () => {
  hasFiles('A-01.webp', 'clean/A-01.webp', 'clean/A-02.webp', 'A-02.webp');
  await aegisPhotos.prepare();
  expect(aegisPhotos.urlOf('A-01')).toBe(`${FILES}/clean/A-01.webp`);
  expect(aegisPhotos.urlOf('A-02')).toBe(`${FILES}/clean/A-02.webp`);
});

test('finds the arts of a card', async () => {
  hasFiles('A-01_P10.webp', 'A-01_P2.webp', 'A-01.webp', 'A-011_P3.webp', 'A-02_P1.webp');
  expect(await aegisPhotos.findArts('A-01')).toEqual([0, 2, 10]);
  expect(await aegisPhotos.findArts('A-02')).toEqual([1]);
  expect(await aegisPhotos.findArts('A-03')).toEqual([]);
});

test('gets the list once an hour, as new cards are revealed all the time', async () => {
  hasFiles();
  await Promise.all([aegisPhotos.prepare(), aegisPhotos.prepare()]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(60 * 60_000);
  hasFiles('A-01.webp');
  await aegisPhotos.prepare();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(aegisPhotos.urlOf('A-01')).not.toBeNull();
});

test('waits a while before it asks again after a failure', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 403 });
  await expect(aegisPhotos.prepare()).rejects.toThrow('403');
  await expect(aegisPhotos.prepare()).rejects.toThrow('403');
  expect(fetchMock).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(5 * 60_000);
  hasFiles();
  await aegisPhotos.prepare();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('uses only servers that the Windows app can reach', async () => {
  hasFiles('A-01.webp');
  await aegisPhotos.prepare();
  for (const url of [aegisPhotos.urlOf('A-01')!, fetchMock.mock.calls[0][0]]) {
    expect(cardServers).toContain(new URL(url).origin);
  }
});
