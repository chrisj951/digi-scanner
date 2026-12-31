import cardServers from '../../desktop/cardServers.json';
import { PRICE_SOURCE } from './priceSource';

test('the Windows app can reach the price source', async () => {
  const fetchMock = jest.fn().mockRejectedValue(new Error('Not in tests'));
  global.fetch = fetchMock;
  await expect(PRICE_SOURCE.fetchPrices()).rejects.toThrow();
  expect(cardServers).toContain(new URL(fetchMock.mock.lastCall![0]).origin);
});
