import type { tcgcsvPrices as TcgcsvPrices } from './tcgcsvPrices';

let mockIsWindowsApp = false;
jest.mock('../platform/isWindowsApp', () => ({
  get isWindowsApp() {
    return mockIsWindowsApp;
  },
}));
jest.mock('../cards/tcgplayerProducts.json', () => ({ 'BT1-010': { 1: 0, 2: 1 } }));

type Answer = { status?: number; text?: string; json?: unknown } | Error;
const LAST_UPDATED = 'last-updated.txt';
const PRODUCTS = 'tcgplayerProducts.json';
let answers: Record<string, Answer | Answer[]>;
const warn = jest.fn();

const fetchMock = jest.fn(async (url: string, _options: RequestInit) => {
  const name = Object.keys(answers).find((end) => url.endsWith(`/${end}`))!;
  const queued = answers[name];
  const answer = Array.isArray(queued) ? queued.shift()! : queued;
  if (answer instanceof Error) throw answer;
  const { status = 200, text, json } = answer;
  return { ok: status === 200, status, text: async () => text, json: async () => json };
});

const pricesOf = (...prices: [number, number | null][]) => ({
  json: { results: prices.map(([productId, marketPrice]) => ({ productId, marketPrice })) },
});
const setsOf = (...ids: number[]) => ({ json: { results: ids.map((groupId) => ({ groupId })) } });

/** Waits until it is done, without the pauses. */
async function fetchPrices() {
  let source: typeof TcgcsvPrices;
  jest.isolateModules(() => ({ tcgcsvPrices: source } = jest.requireActual('./tcgcsvPrices')));
  const fetching = source!.fetchPrices();
  fetching.catch(() => {}); // It is checked once the timers ran.
  await jest.runAllTimersAsync();
  return fetching;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(warn.mockReset());
  mockIsWindowsApp = false;
  global.fetch = fetchMock.mockClear() as unknown as typeof fetch;
  answers = {
    [LAST_UPDATED]: { text: '2026-12-30T20:05:56+0000' },
    groups: setsOf(10, 20),
    '10/prices': pricesOf([1, 0.5], [1, 0.3], [2, null]),
    '20/prices': pricesOf([3, 7]),
    [PRODUCTS]: { json: { 'BT1-029': { 3: 0 } } },
  };
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('has the prices of all sets, with the cheapest finish', async () => {
  await expect(fetchPrices()).resolves.toEqual({
    day: '2026-12-30',
    usd: { 'BT1-010': 0.3, 'BT1-010_P1': null, 'BT1-029': 7 },
    assumed: { 'BT1-010': 0.3, 'BT1-029': 7 },
  });
});

test.each([
  ['has a name on phones, as the server refuses the default one', false, 'card-prices/1.0'],
  ['has none in the Windows app, where pages may not choose it', true, undefined],
])('%s', async (_, isWindowsApp, name) => {
  mockIsWindowsApp = isWindowsApp;
  await fetchPrices();
  for (const [, { headers }] of fetchMock.mock.calls) {
    expect((headers as Record<string, string> | undefined)?.['User-Agent']).toBe(name);
  }
});

test.each([
  ['GitHub is not reachable', new Error('Offline'), 1],
  ['the list has an unknown format', { json: { 'BT1-029': 'something' } }, 0],
])('uses the products that came with the app if %s', async (_, answer, warnings) => {
  answers[PRODUCTS] = answer;
  const { usd } = await fetchPrices();
  expect(usd).toEqual({ 'BT1-010': 0.3, 'BT1-010_P1': null });
  expect(warn).toHaveBeenCalledTimes(warnings);
});

test('tries again after a problem', async () => {
  answers['20/prices'] = [new Error('Offline'), { status: 500 }, pricesOf([3, 7])];
  await expect(fetchPrices()).resolves.toMatchObject({ usd: { 'BT1-029': 7 } });
});

test('gives up on a server that does not answer', async () => {
  fetchMock.mockImplementationOnce(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal!.addEventListener('abort', () => reject(new Error('Aborted')));
      }),
  );
  await expect(fetchPrices()).resolves.toMatchObject({ day: '2026-12-30' });
});

test('fails instead of leaving out a set that could not be loaded', async () => {
  answers['20/prices'] = { status: 500 };
  await expect(fetchPrices()).rejects.toThrow('500');
});

test('leaves out a new set that has no prices yet', async () => {
  answers['20/prices'] = { status: 403 };
  await expect(fetchPrices()).resolves.toMatchObject({ usd: { 'BT1-029': null } });
});

test('fails if the server refuses several sets', async () => {
  answers.groups = setsOf(10, 20, 20, 20, 20);
  answers['20/prices'] = { status: 404 };
  await expect(fetchPrices()).rejects.toThrow('refused');
});

test.each([
  ['the day is unknown', LAST_UPDATED, { text: 'something' }, 'unknown format'],
  ['the day is missing', LAST_UPDATED, { status: 404 }, 'unknown format'],
  ['the sets are missing', 'groups', { status: 404 }, 'unknown format'],
  ['a file has another format', '10/prices', { json: {} }, 'unknown format'],
  ['there are no sets', 'groups', setsOf(), 'no prices'],
])('fails if %s', async (_, file, answer, message) => {
  answers[file] = answer;
  await expect(fetchPrices()).rejects.toThrow(message);
});
