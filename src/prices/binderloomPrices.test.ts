import { binderloomPrices } from './binderloomPrices';

const fetchMock = jest.fn();
const answer = (json: unknown) => fetchMock.mockResolvedValue({ ok: true, json: async () => json });

beforeEach(() => {
  global.fetch = fetchMock.mockReset();
});

test('has the price of each art, without sealed products and those without an art', async () => {
  answer({
    day: '2026-12-30',
    usd: { 'BT17-078': 1.1, 'BT17-078_P2': 599.96, 'sealed-736144': 123.46, 'tcg-735368': 2 },
  });
  await expect(binderloomPrices.fetchPrices()).resolves.toEqual({
    day: '2026-12-30',
    usd: { 'BT17-078': 1.1, 'BT17-078_P2': 599.96 },
  });
});

test.each([
  ['no prices', { day: '2026-12-30' }],
  ['prices that are no numbers', { day: '2026-12-30', usd: { 'BT17-078': '$1.10' } }],
  ['no day', { usd: { 'BT17-078': 1.1 } }],
])('fails if the file has %s', async (_problem, json) => {
  answer(json);
  await expect(binderloomPrices.fetchPrices()).rejects.toThrow('unknown format');
});

test('fails if the server has a problem', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 404 });
  await expect(binderloomPrices.fetchPrices()).rejects.toThrow('404');
});
