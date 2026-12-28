import { digimonCardIoSource } from './digimonCardIoSource';

const fetchMock = jest.fn();
const originalFetch = globalThis.fetch;

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});

afterAll(() => {
  globalThis.fetch = originalFetch;
});

const respondWith = (body: unknown) =>
  fetchMock.mockResolvedValue({ ok: true, json: async () => body });

test('converts the API response to cards', async () => {
  respondWith([{ name: 'Agumon', id: 'BT1-010', type: 'Digimon', color: 'Red' }]);
  await expect(digimonCardIoSource.fetchCards()).resolves.toEqual([
    {
      name: 'Agumon',
      number: 'BT1-010',
      details: { type: 'Digimon', colors: ['Red'], traits: [], effects: {}, keywords: [] },
    },
  ]);
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('digimoncard.io'));
});

test('rejects failed requests', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 503 });
  await expect(digimonCardIoSource.fetchCards()).rejects.toThrow('503');
});

test.each([[[]], [{ error: 'No cards' }]])('rejects an unusable body: %j', async (body) => {
  respondWith(body);
  await expect(digimonCardIoSource.fetchCards()).rejects.toThrow('empty or malformed');
});
