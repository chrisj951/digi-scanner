import cardServers from '../../desktop/cardServers.json';

const mockDisk: { content: string | null; failWrites: boolean } = {
  content: null,
  failWrites: false,
};
jest.mock('../platform/documentFile', () => ({
  documentFile: () => ({
    text: async () => {
      if (mockDisk.content === null) throw new Error('No such file');
      return mockDisk.content;
    },
    write: async (content: string) => {
      if (mockDisk.failWrites) throw new Error('Disk full');
      mockDisk.content = content;
    },
  }),
}));

const FILES =
  'https://raw.githubusercontent.com/vinicius3333/aegis-digimon-tcg/HEAD/data/card-images';
const originalFetch = globalThis.fetch;
const fetchMock = jest.fn();
let aegisPreviews: typeof import('./aegisPhotos').aegisPreviews;
let aegisScans: typeof import('./aegisPhotos').aegisScans;

const hasFiles = (...paths: string[]) =>
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ tree: paths.map((path) => ({ path })) }),
  });

/** The list is kept in memory until the app is closed. */
const restartApp = () =>
  jest.isolateModules(() => {
    ({ aegisPreviews, aegisScans } =
      jest.requireActual<typeof import('./aegisPhotos')>('./aegisPhotos'));
  });

beforeEach(() => {
  jest.useFakeTimers();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
  Object.assign(mockDisk, { content: null, failWrites: false });
  restartApp();
});
afterEach(() => jest.useRealTimers());
afterAll(() => {
  globalThis.fetch = originalFetch;
});

test('knows only the English images that are in the list', async () => {
  hasFiles('README.md', 'clean', 'EX14-025-J.webp', 'EX14-024.webp', 'EX14-024_P1.webp');
  expect(aegisPreviews.urlOf('EX14-024')).toBeNull();
  await aegisPreviews.prepare!();
  expect(aegisPreviews.urlOf('EX14-024')).toBe(`${FILES}/EX14-024.webp`);
  expect(aegisPreviews.urlOf('EX14-024_P1')).toBe(`${FILES}/EX14-024_P1.webp`);
  expect(aegisPreviews.urlOf('EX14-025')).toBeNull();
});

test('keeps scans apart from previews, and shares the list', async () => {
  hasFiles('A-01.webp', 'clean/A-01.webp', 'clean/A-01_P1.webp', 'clean/P-194.webp');
  expect(await aegisScans.findArts('A-01')).toEqual([0, 1]);
  expect(await aegisPreviews.findArts('A-01')).toEqual([0]);
  expect(aegisScans.urlOf('A-01')).toBe(`${FILES}/clean/A-01.webp`);
  expect(aegisPreviews.urlOf('A-01')).toBe(`${FILES}/A-01.webp`);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('leaves out scans of another version of the card', async () => {
  hasFiles('clean/P-194.webp');
  expect(await aegisScans.findArts('P-194')).toEqual([]);
});

test('finds the arts of a card', async () => {
  hasFiles('A-01_P10.webp', 'A-01_P2.webp', 'A-01.webp', 'A-011_P3.webp', 'A-02_P1.webp');
  expect(await aegisPreviews.findArts('A-01')).toEqual([0, 2, 10]);
  expect(await aegisPreviews.findArts('A-02')).toEqual([1]);
  expect(await aegisPreviews.findArts('A-03')).toEqual([]);
});

test('gets the list once an hour, as new cards are revealed all the time', async () => {
  hasFiles();
  await Promise.all([aegisPreviews.prepare!(), aegisPreviews.prepare!()]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(60 * 60_000);
  hasFiles('A-01.webp');
  await aegisPreviews.prepare!();
  await jest.advanceTimersByTimeAsync(0);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(aegisPreviews.urlOf('A-01')).not.toBeNull();
});

test('waits a while before it asks again after a failure', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 403 });
  await expect(aegisPreviews.prepare!()).rejects.toThrow('403');
  await expect(aegisPreviews.prepare!()).rejects.toThrow('403');
  expect(fetchMock).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(5 * 60_000);
  hasFiles();
  await aegisPreviews.prepare!();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('uses the saved list without a connection', async () => {
  hasFiles('A-01.webp');
  await aegisPreviews.prepare!();
  restartApp();
  fetchMock.mockRejectedValue(new Error('Offline'));
  await aegisPreviews.prepare!();
  expect(aegisPreviews.urlOf('A-01')).toBe(`${FILES}/A-01.webp`);
});

test('uses the saved list until a newer one is downloaded', async () => {
  hasFiles('A-01.webp');
  await aegisPreviews.prepare!();
  restartApp();
  let answer: (response: unknown) => void = () => {};
  fetchMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await aegisPreviews.prepare!();
  expect(aegisPreviews.urlOf('A-01')).not.toBeNull();
  expect(aegisPreviews.urlOf('A-02')).toBeNull();

  answer({ ok: true, json: async () => ({ tree: [{ path: 'A-02.webp' }] }) });
  await jest.advanceTimersByTimeAsync(0);
  expect(aegisPreviews.urlOf('A-02')).not.toBeNull();
});

test('keeps the list it has if there is no newer one', async () => {
  hasFiles('A-01.webp');
  await aegisPreviews.prepare!();
  jest.advanceTimersByTime(60 * 60_000);
  fetchMock.mockRejectedValue(new Error('Offline'));
  await aegisPreviews.prepare!();
  expect(aegisPreviews.urlOf('A-01')).not.toBeNull();
});

test('works if the list can not be saved', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockDisk.failWrites = true;
  hasFiles('A-01.webp');
  await aegisPreviews.prepare!();
  expect(aegisPreviews.urlOf('A-01')).not.toBeNull();
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});

test('does not hold up other images for long if GitHub does not answer', async () => {
  fetchMock.mockImplementation(
    (_url, { signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener('abort', () => reject(new Error('Aborted'))),
      ),
  );
  const prepared = expect(aegisPreviews.prepare!()).rejects.toThrow('Aborted');
  await jest.advanceTimersByTimeAsync(5_000);
  await prepared;
});

test('uses only servers that the Windows app can reach', async () => {
  hasFiles('A-01.webp');
  await aegisPreviews.prepare!();
  for (const url of [aegisPreviews.urlOf('A-01')!, fetchMock.mock.calls[0][0]]) {
    expect(cardServers).toContain(new URL(url).origin);
  }
});
