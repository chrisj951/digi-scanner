import { useEffect, useState } from 'react';

import { loadPrices } from './priceStore.ts';
import type { Prices } from './types.ts';

/** The prices of all arts, or null while they load and if there are none. */
export function usePrices(): Prices | null {
  const [prices, setPrices] = useState<Prices | null>(null);
  useEffect(() => {
    void loadPrices().then(setPrices);
  }, []);
  return prices;
}
