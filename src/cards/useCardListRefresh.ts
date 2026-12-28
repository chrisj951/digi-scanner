import { useEffect, useState } from 'react';

import { readSavedCards, refreshCards, type StoredCards } from './cardStore.ts';
import { digimonCardIoSource } from './digimonCardIoSource.ts';

export type RefreshStatus = 'idle' | 'refreshing' | 'done' | 'failed';

/** The card list saved on the device, and a way to download it again. */
export function useCardListRefresh() {
  /** Undefined until the device has been checked, null if nothing is saved. */
  const [saved, setSaved] = useState<StoredCards | null>();
  const [status, setStatus] = useState<RefreshStatus>('idle');

  useEffect(() => {
    // A refresh that finished first is newer than what was read.
    void readSavedCards().then((found) => setSaved((current) => current ?? found));
  }, []);

  async function refresh() {
    setStatus('refreshing');
    try {
      setSaved(await refreshCards(digimonCardIoSource));
      setStatus('done');
    } catch (error) {
      console.warn('Could not refresh the card list', error);
      setStatus('failed');
    }
  }

  return { saved, status, refresh };
}
