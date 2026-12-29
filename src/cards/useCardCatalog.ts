import { useCallback, useEffect, useState } from 'react';

import { CardCatalog } from './CardCatalog.ts';
import { loadCards, onCardsRefreshed } from './cardStore.ts';
import { digimonCardIoSource } from './digimonCardIoSource.ts';

export type CardCatalogState =
  | { status: 'loading' }
  | { status: 'ready'; catalog: CardCatalog }
  | { status: 'error'; retry: () => void };

export function useCardCatalog(): CardCatalogState {
  const [catalog, setCatalog] = useState<CardCatalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadCards(digimonCardIoSource).then(
      (cards) => {
        if (!cancelled) setCatalog(new CardCatalog(cards));
      },
      (error) => {
        console.warn('Could not load the card list', error);
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => onCardsRefreshed(retry), [retry]);

  if (catalog) return { status: 'ready', catalog };
  return failed ? { status: 'error', retry } : { status: 'loading' };
}
