import cardServers from '../../desktop/cardServers.json';
import { PRICE_SOURCE } from './priceSource';

test('the Windows app can reach the price source', async () => {
  jest.useFakeTimers();
  const fetchMock = jest.fn().mockRejectedValue(new Error('Not in tests'));
  global.fetch = fetchMock;
  const failed = expect(PRICE_SOURCE.fetchPrices()).rejects.toThrow();
  await jest.runAllTimersAsync(); // It tries a few times.
  await failed;
  expect(cardServers).toContain(new URL(fetchMock.mock.lastCall![0]).origin);
});
