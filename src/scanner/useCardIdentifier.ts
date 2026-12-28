import { useCallback, useRef, useState } from 'react';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import { CardTracker } from './CardTracker.ts';

/** Feed it recognized text; it reports which card is currently in view. */
export function useCardIdentifier(catalog: CardCatalog | null) {
  const [card, setCard] = useState<Card | null>(null);
  const tracker = useRef<CardTracker | null>(null);

  const handleText = useCallback(
    (text: string) => {
      if (!catalog) return;
      tracker.current ??= new CardTracker();
      setCard(tracker.current.update(catalog.findInText(text), Date.now()));
    },
    [catalog],
  );

  return { card, handleText };
}
