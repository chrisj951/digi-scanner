import type * as Store from './cardPagesStore';
import type { refreshCards as RefreshCards } from './cardStore';
import type * as Tcgplayer from './tcgplayer';

const mockDisk: { content: string | null } = { content: null };
jest.mock('../platform/documentFile', () => ({
  documentFile: (name: string) => ({
    exists: false, // For the card list, which uses the same mock.
    async text() {
      if (mockDisk.content === null) throw new Error('No file');
      return mockDisk.content;
    },
    async write(content: string) {
      if (name === 'tcgplayer-card-pages.json') mockDisk.content = content;
    },
  }),
}));

const HOUR_MS = 60 * 60 * 1000;
const NOW = new Date('2026-12-31T12:00:00Z').getTime();
const save = (pages: unknown, ageInHours: number) => {
  mockDisk.content = JSON.stringify({ savedAt: NOW - ageInHours * HOUR_MS, pages });
};

const fetchMock = jest.fn();
const warn = jest.fn();
let loadCardPages: typeof Store.loadCardPages;
let tcgplayerUrl: typeof Tcgplayer.tcgplayerUrl;
let refreshCards: typeof RefreshCards;

const setsOf = (number: string) =>
  new URL(tcgplayerUrl({ number, name: 'Agumon' })).searchParams.get('setName');

/** Lets downloads in the background finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  mockDisk.content = null;
  global.fetch = fetchMock;
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ 'NEW-01': ['new'] }) });
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.spyOn(console, 'warn').mockImplementation(warn.mockReset());
  // Each test is a new start of the app.
  jest.resetModules();
  ({ loadCardPages } = jest.requireActual('./cardPagesStore'));
  ({ tcgplayerUrl } = jest.requireActual('./tcgplayer'));
  ({ refreshCards } = jest.requireActual('./cardStore'));
});

afterEach(() => jest.restoreAllMocks());

test('downloads and saves the sets on first use, and keeps those of the app', async () => {
  await loadCardPages();
  await settle();
  expect(setsOf('NEW-01')).toBe('new');
  expect(setsOf('P-178')).toContain('limited-card-pack-another-knight');
  expect(JSON.parse(mockDisk.content!)).toEqual({ savedAt: NOW, pages: { 'NEW-01': ['new'] } });
});

test('uses sets of the last day without downloading', async () => {
  save({ 'SAVED-01': ['saved'] }, 23);
  await loadCardPages();
  await settle();
  expect(setsOf('SAVED-01')).toBe('saved');
  expect(fetchMock).not.toHaveBeenCalled();
});

test('uses outdated sets right away, and downloads new ones once', async () => {
  save({ 'SAVED-01': ['saved'] }, 24);
  await Promise.all([loadCardPages(), loadCardPages()]);
  expect(setsOf('SAVED-01')).toBe('saved');
  await settle();
  expect(setsOf('NEW-01')).toBe('new');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('downloads even recent sets when the card list is refreshed', async () => {
  save({ 'SAVED-01': ['saved'] }, 1);
  await refreshCards({ fetchCards: async () => [{ number: 'BT1-010', name: 'Agumon' }] });
  await settle();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(setsOf('NEW-01')).toBe('new');
});

test.each([
  ['the server has a problem', { ok: false, status: 500 }],
  ['the format is unknown', { ok: true, json: async () => ({ 'NEW-01': 'something else' }) }],
  ['the file is empty', { ok: true, json: async () => null }],
])('keeps the saved sets when %s', async (_problem, response) => {
  save({ 'SAVED-01': ['saved'] }, 48);
  const saved = mockDisk.content;
  fetchMock.mockResolvedValue(response);
  await loadCardPages();
  await settle();
  expect(warn).toHaveBeenCalledTimes(1);
  expect(setsOf('SAVED-01')).toBe('saved');
  expect(mockDisk.content).toBe(saved);
});

test('replaces saved sets that have an unknown format', async () => {
  save({}, 1);
  await loadCardPages();
  await settle();
  expect(setsOf('NEW-01')).toBe('new');
});
