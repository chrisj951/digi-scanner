import { loadCards, onCardsRefreshed, refreshCards } from './cardStore';

const mockDisk: { content: string | null; failWrites: boolean } = {
  content: null,
  failWrites: false,
};

jest.mock('expo-file-system', () => ({
  Paths: { document: 'document' },
  File: class {
    get exists() {
      return mockDisk.content !== null;
    }
    async text() {
      return mockDisk.content;
    }
    async write(content: string) {
      if (mockDisk.failWrites) throw new Error('Disk full');
      mockDisk.content = content;
    }
  },
}));

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-28T12:00:00Z').getTime();
const oldCards = [{ number: 'BT1-010', name: 'Agumon' }];
const newCards = [...oldCards, { number: 'BT1-029', name: 'Gabumon' }];

const fetchCards = jest.fn();
const source = { fetchCards };
const saveToDisk = (cards: unknown, ageInDays: number) => {
  mockDisk.content = JSON.stringify({ version: 5, savedAt: NOW - ageInDays * DAY_MS, cards });
};

beforeEach(() => {
  mockDisk.content = null;
  mockDisk.failWrites = false;
  fetchCards.mockReset().mockResolvedValue(newCards);
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
});

afterEach(() => jest.restoreAllMocks());

test('downloads and saves the list on first use', async () => {
  await expect(loadCards(source)).resolves.toEqual(newCards);
  expect(JSON.parse(mockDisk.content!)).toEqual({
    version: 5,
    savedAt: NOW,
    cards: newCards,
  });
});

test('uses a recent copy without downloading', async () => {
  saveToDisk(oldCards, 6);
  await expect(loadCards(source)).resolves.toEqual(oldCards);
  expect(fetchCards).not.toHaveBeenCalled();
});

test('uses a copy older than a week right away, and refreshes it once in the background', async () => {
  saveToDisk(oldCards, 8);
  const refreshed = new Promise<void>((resolve) => {
    const stop = onCardsRefreshed(() => {
      stop();
      resolve();
    });
  });
  const loads = [loadCards(source), loadCards(source)];
  await expect(Promise.all(loads)).resolves.toEqual([oldCards, oldCards]);
  await refreshed;
  expect(fetchCards).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mockDisk.content!).savedAt).toBe(NOW);
  await expect(loadCards(source)).resolves.toEqual(newCards);
});

test('offers the saved cards in place of a source that is unavailable', async () => {
  saveToDisk(oldCards, 1);
  await refreshCards(source);
  expect(fetchCards).toHaveBeenCalledWith(oldCards);
});

describe('with a recent copy from before cards had details', () => {
  beforeEach(() => {
    mockDisk.content = JSON.stringify({ savedAt: NOW, cards: oldCards });
  });

  test('downloads the list again, without using the copy for it', async () => {
    await expect(loadCards(source)).resolves.toEqual(newCards);
    expect(fetchCards).toHaveBeenCalledWith([]);
  });

  test('still uses the copy when offline', async () => {
    fetchCards.mockRejectedValue(new Error('Offline'));
    await expect(loadCards(source)).resolves.toEqual(oldCards);
  });
});

test('keeps an outdated copy when offline', async () => {
  const warned = new Promise<void>((resolve) => {
    jest.spyOn(console, 'warn').mockImplementation(() => resolve());
  });
  saveToDisk(oldCards, 30);
  fetchCards.mockRejectedValue(new Error('Offline'));
  await expect(loadCards(source)).resolves.toEqual(oldCards);
  await warned;
  expect(JSON.parse(mockDisk.content!).cards).toEqual(oldCards);
});

test('fails when offline with nothing saved', async () => {
  fetchCards.mockRejectedValue(new Error('Offline'));
  await expect(loadCards(source)).rejects.toThrow('Offline');
});

test('replaces an unreadable copy', async () => {
  mockDisk.content = '{ not json';
  await expect(loadCards(source)).resolves.toEqual(newCards);
});

test.each([[[]], ['nonsense']])('replaces a copy with unusable cards: %j', async (cards) => {
  saveToDisk(cards, 0);
  await expect(loadCards(source)).resolves.toEqual(newCards);
});

test('still returns cards when saving fails', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockDisk.failWrites = true;
  await expect(loadCards(source)).resolves.toEqual(newCards);
  expect(warn).toHaveBeenCalledTimes(1);
});

test('refreshes even a recent copy on request', async () => {
  saveToDisk(oldCards, 1);
  await expect(refreshCards(source)).resolves.toEqual({
    version: 5,
    savedAt: NOW,
    cards: newCards,
  });
  await expect(loadCards(source)).resolves.toEqual(newCards);
  expect(fetchCards).toHaveBeenCalledTimes(1);
});

test('tells open screens about a refresh, until they stop listening', async () => {
  const listener = jest.fn();
  const stop = onCardsRefreshed(listener);
  await refreshCards(source);
  stop();
  await refreshCards(source);
  expect(listener).toHaveBeenCalledTimes(1);
});

test('keeps the saved copy when a requested refresh fails', async () => {
  saveToDisk(oldCards, 1);
  fetchCards.mockRejectedValue(new Error('Offline'));
  await expect(refreshCards(source)).rejects.toThrow('Offline');
  await expect(loadCards(source)).resolves.toEqual(oldCards);
});
