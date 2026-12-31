import type * as Store from './priceStore';
import type { Prices } from './types';

const mockDisk: { content: string | null } = { content: null };
const mockFetchPrices = jest.fn();
jest.mock('../platform/documentFile', () => ({
  documentFile: () => ({
    async text() {
      if (mockDisk.content === null) throw new Error('No file');
      return mockDisk.content;
    },
    async write(content: string) {
      mockDisk.content = content;
    },
  }),
}));
jest.mock('./priceSource', () => ({
  PRICE_SOURCE: { name: 'test', fetchPrices: () => mockFetchPrices() },
}));

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const NOW = new Date('2026-12-31T12:00:00Z').getTime();
const older: Prices = { day: '2026-12-29', usd: { 'BT1-010': 1 } };
const newer: Prices = { day: '2026-12-30', usd: { 'BT1-010': 2 } };
const save = (ageInHours: number, source = 'test', prices: unknown = older) => {
  mockDisk.content = JSON.stringify({ source, savedAt: NOW - ageInHours * HOUR_MS, prices });
};

const warn = jest.fn();
const setTime = (time: number) => jest.spyOn(Date, 'now').mockReturnValue(time);
let store: typeof Store;

/** A download that is running until the test finishes it. */
function startDownload() {
  let finish!: (prices: Prices) => void;
  mockFetchPrices.mockReturnValue(new Promise<Prices>((resolve) => (finish = resolve)));
  const updating = store.updatePrices();
  return async () => {
    finish(newer);
    await updating;
  };
}
/** Lets the saved prices be read. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  mockDisk.content = null;
  mockFetchPrices.mockReset().mockResolvedValue(newer);
  setTime(NOW);
  jest.spyOn(console, 'warn').mockImplementation(warn.mockReset());
  // Each test is a new start of the app.
  jest.resetModules();
  store = jest.requireActual('./priceStore');
});

afterEach(() => jest.restoreAllMocks());

test('downloads the prices once on first use, saves them and tells open screens', async () => {
  const listener = jest.fn();
  store.subscribeToPrices(listener);
  expect(store.getPrices()).toBeNull();
  await Promise.all([store.updatePrices(), store.updatePrices()]);
  expect(store.getPrices()).toEqual(newer);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(mockFetchPrices).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mockDisk.content!)).toEqual({ source: 'test', savedAt: NOW, prices: newer });
});

test('uses prices of the last day without downloading', async () => {
  save(23);
  await store.updatePrices();
  expect(store.getPrices()).toEqual(older);
  expect(mockFetchPrices).not.toHaveBeenCalled();
});

test('downloads again a day later while the app keeps running', async () => {
  await store.updatePrices();
  setTime(NOW + 24 * HOUR_MS);
  await store.updatePrices();
  expect(mockFetchPrices).toHaveBeenCalledTimes(2);
});

test('shows the saved prices while it downloads', async () => {
  save(24);
  const finish = startDownload();
  await settle();
  expect(store.getPrices()).toEqual(older);
  await finish();
  expect(store.getPrices()).toEqual(newer);
});

test('does not change prices until all screens that show them are closed', async () => {
  save(24);
  const finish = startDownload();
  await settle();
  const listener = jest.fn();
  const closeCollection = store.subscribeToPrices(listener);
  const closeDetails = store.subscribeToPrices(jest.fn());
  await finish();
  expect(store.getPrices()).toEqual(older);
  closeDetails();
  expect(store.getPrices()).toEqual(older);
  closeCollection();
  expect(store.getPrices()).toEqual(newer);
  expect(listener).not.toHaveBeenCalled();
});

test('replaces the prices of another source, but shows them until then', async () => {
  save(1, 'another');
  const finish = startDownload();
  await settle();
  expect(store.getPrices()).toEqual(older);
  await finish();
  expect(store.getPrices()).toEqual(newer);
});

test('replaces prices that were saved while the clock was wrong', async () => {
  save(-1000);
  await store.updatePrices();
  expect(store.getPrices()).toEqual(newer);
});

test('ignores a file with something else in it', async () => {
  save(1, 'test', {});
  await store.updatePrices();
  expect(store.getPrices()).toEqual(newer);
});

test('keeps outdated prices if the download fails, and tries again after a while', async () => {
  save(48);
  const saved = mockDisk.content;
  mockFetchPrices.mockRejectedValueOnce(new Error('Offline'));
  await store.updatePrices();
  expect(store.getPrices()).toEqual(older);
  expect(mockDisk.content).toBe(saved);
  expect(warn).toHaveBeenCalledTimes(1);

  setTime(NOW + 9 * MINUTE_MS);
  await store.updatePrices();
  expect(mockFetchPrices).toHaveBeenCalledTimes(1);
  setTime(NOW + 10 * MINUTE_MS);
  await store.updatePrices();
  expect(store.getPrices()).toEqual(newer);
});

test('has no prices if there never were any', async () => {
  mockFetchPrices.mockRejectedValue(new Error('Offline'));
  await store.updatePrices();
  const close = store.subscribeToPrices(jest.fn());
  close();
  expect(store.getPrices()).toBeNull();
});
