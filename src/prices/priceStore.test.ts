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

const HOUR_MS = 60 * 60 * 1000;
const NOW = new Date('2026-12-31T12:00:00Z').getTime();
const older: Prices = { day: '2026-12-29', usd: { 'BT1-010': 1 } };
const newer: Prices = { day: '2026-12-30', usd: { 'BT1-010': 2 } };
const save = (ageInHours: number, source = 'test') => {
  mockDisk.content = JSON.stringify({
    source,
    savedAt: NOW - ageInHours * HOUR_MS,
    prices: older,
  });
};

const warn = jest.fn();
let loadPrices: typeof Store.loadPrices;

/** Lets downloads in the background finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  mockDisk.content = null;
  mockFetchPrices.mockReset().mockResolvedValue(newer);
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.spyOn(console, 'warn').mockImplementation(warn.mockReset());
  // Each test is a new start of the app.
  jest.resetModules();
  ({ loadPrices } = jest.requireActual('./priceStore'));
});

afterEach(() => jest.restoreAllMocks());

test('downloads the prices once on first use, and saves them', async () => {
  await expect(Promise.all([loadPrices(), loadPrices()])).resolves.toEqual([newer, newer]);
  expect(mockFetchPrices).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mockDisk.content!)).toEqual({ source: 'test', savedAt: NOW, prices: newer });
});

test('uses prices of the last day without downloading', async () => {
  save(23);
  await expect(loadPrices()).resolves.toEqual(older);
  expect(mockFetchPrices).not.toHaveBeenCalled();
});

test('uses outdated prices right away, and new ones the next time', async () => {
  save(24);
  await expect(loadPrices()).resolves.toEqual(older);
  await settle();
  await expect(loadPrices()).resolves.toEqual(newer);
  expect(mockFetchPrices).toHaveBeenCalledTimes(1);
});

test('replaces the prices of another source', async () => {
  save(1, 'another');
  await expect(loadPrices()).resolves.toEqual(newer);
});

test('keeps outdated prices if there are no new ones', async () => {
  save(48);
  mockFetchPrices.mockRejectedValue(new Error('Offline'));
  await loadPrices();
  await settle();
  await expect(loadPrices()).resolves.toEqual(older);
  expect(warn).toHaveBeenCalled();
});

test('has no prices if there never were any', async () => {
  mockFetchPrices.mockRejectedValue(new Error('Offline'));
  await expect(loadPrices()).resolves.toBeNull();
});
