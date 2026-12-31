import { useEffect } from 'react';
import { AppState } from 'react-native';

import { updatePrices } from './priceStore.ts';

/** Keeps the prices up to date, once a day when the app is started or returned to. */
export function usePriceUpdates() {
  useEffect(() => {
    void updatePrices();
    // Phones keep apps running for days.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void updatePrices();
    });
    return () => subscription.remove();
  }, []);
}
