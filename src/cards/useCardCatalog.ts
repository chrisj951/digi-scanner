import { useCallback, useEffect, useState } from 'react';

import { CardCatalog } from './CardCatalog.ts';
import { cardSource } from './cardSource.ts';
import { loadCards, onCardsRefreshed } from './cardStore.ts';

export type CardCatalogState =
  | { status: 'loading' }
  | { status: 'ready'; catalog: CardCatalog }
  | { status: 'error'; retry: () => void };

/** Shared by all screens, as reading the list takes a while. */
let shared: { loading?: Promise<CardCatalog>; catalog: CardCatalog | null } = { catalog: null };
// This listens before any screen does, so that they don't get the old list again.
onCardsRefreshed(() => {
  shared = { catalog: null };
});

function loadCatalog(): Promise<CardCatalog> {
  const current = shared; // A refresh in the meantime starts a new one.
  current.loading ??= loadCards(cardSource).then(
    (cards) => (current.catalog = new CardCatalog(cards)),
    (error) => {
      current.loading = undefined;
      throw error;
    },
  );
  return current.loading;
}

export function useCardCatalog(): CardCatalogState {
  const [catalog, setCatalog] = useState(shared.catalog);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadCatalog().then(
      (newCatalog) => {
        if (!cancelled) setCatalog(newCatalog);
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
