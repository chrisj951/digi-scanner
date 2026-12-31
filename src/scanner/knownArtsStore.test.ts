import type { refreshCards as RefreshCards } from '../cards/cardStore';
import type * as Store from './knownArtsStore';
import type * as Recognizer from './recognizeArt';

const mockDisk: { content: string | null } = { content: null };
jest.mock('../platform/documentFile', () => ({
  documentFile: (name: string) => ({
    exists: false, // For the card list, which uses the same mock.
    async text() {
      if (mockDisk.content === null) throw new Error('No file');
      return mockDisk.content;
    },
    async write(content: string) {
      if (name === 'known-arts.json') mockDisk.content = content;
    },
  }),
}));

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-31T12:00:00Z').getTime();
const picture = 'A'.repeat(504);
const artsOf = (number: string) => ({
  [number]: [
    { arts: [0], pictures: [picture] },
    { arts: [1], pictures: [picture] },
  ],
});
const save = (arts: unknown, ageInDays: number) => {
  mockDisk.content = JSON.stringify({ savedAt: NOW - ageInDays * DAY_MS, arts });
};

const fetchMock = jest.fn();
const warn = jest.fn();
let loadKnownArts: typeof Store.loadKnownArts;
let hasKnownArts: typeof Recognizer.hasKnownArts;
let refreshCards: typeof RefreshCards;

/** Lets downloads in the background finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  mockDisk.content = null;
  global.fetch = fetchMock;
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => artsOf('NEW-01') });
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.spyOn(console, 'warn').mockImplementation(warn.mockReset());
  // Each test is a new start of the app.
  jest.resetModules();
  ({ loadKnownArts } = jest.requireActual('./knownArtsStore'));
  ({ hasKnownArts } = jest.requireActual('./recognizeArt'));
  ({ refreshCards } = jest.requireActual('../cards/cardStore'));
});

afterEach(() => jest.restoreAllMocks());

test('downloads and saves the arts on first use, and keeps those of the app', async () => {
  await loadKnownArts();
  await settle();
  expect(hasKnownArts('NEW-01')).toBe(true);
  expect(hasKnownArts('P-036')).toBe(true);
  expect(JSON.parse(mockDisk.content!)).toEqual({ savedAt: NOW, arts: artsOf('NEW-01') });
});

test('uses recent arts without downloading', async () => {
  save(artsOf('SAVED-01'), 6);
  await loadKnownArts();
  await settle();
  expect(hasKnownArts('SAVED-01')).toBe(true);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('uses outdated arts right away, and downloads new ones once', async () => {
  save(artsOf('SAVED-01'), 8);
  let finishDownload!: (response: unknown) => void;
  fetchMock.mockReturnValue(new Promise((resolve) => (finishDownload = resolve)));
  await Promise.all([loadKnownArts(), loadKnownArts()]);
  await settle();
  expect(hasKnownArts('SAVED-01')).toBe(true);
  finishDownload({ ok: true, json: async () => artsOf('NEW-01') });
  await settle();
  expect(hasKnownArts('NEW-01')).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('downloads even recent arts when the card list is refreshed', async () => {
  save(artsOf('SAVED-01'), 1);
  await loadKnownArts();
  await refreshCards({ fetchCards: async () => [{ number: 'BT1-010', name: 'Agumon' }] });
  await settle();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(hasKnownArts('NEW-01')).toBe(true);
});

test.each([
  ['the server has a problem', { ok: false, status: 500 }],
  ['the format is unknown', { ok: true, json: async () => ({ 'NEW-01': 'something else' }) }],
])('keeps the saved arts when %s', async (_problem, response) => {
  save(artsOf('SAVED-01'), 8);
  const saved = mockDisk.content;
  fetchMock.mockResolvedValue(response);
  await loadKnownArts();
  await settle();
  expect(warn).toHaveBeenCalledTimes(1);
  expect(hasKnownArts('SAVED-01')).toBe(true);
  expect(mockDisk.content).toBe(saved);
});

test('replaces saved arts that have an unknown format', async () => {
  save({}, 1);
  await loadKnownArts();
  await settle();
  expect(hasKnownArts('NEW-01')).toBe(true);
});
