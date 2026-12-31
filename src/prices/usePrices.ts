import { useEffect, useSyncExternalStore } from 'react';

import { getPrices, subscribeToPrices, updatePrices } from './priceStore.ts';
import type { Prices } from './types.ts';

/**
 * The prices of all arts, or null while there are none. They don't change once a screen shows them:
 * newer ones wait until all screens with prices are closed.
 */
export function usePrices(): Prices | null {
  // In case the download at the start failed.
  useEffect(() => void updatePrices(), []);
  return useSyncExternalStore(subscribeToPrices, getPrices);
}
