import { useCallback, useRef, useState } from 'react';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import { CardTracker } from './CardTracker.ts';
import type { TextLine } from './types.ts';

/** Feed it recognized text; it reports the card in view and counts new cards. */
export function useCardIdentifier(catalog: CardCatalog | null) {
  const [card, setCard] = useState<Card | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const tracker = useRef<CardTracker | null>(null);

  const handleRead = useCallback(
    (lines: TextLine[]) => {
      if (!catalog) return;
      const sightings = lines.flatMap((line) =>
        catalog.findInText(line.text).map((found) => ({ card: found, line })),
      );
      tracker.current ??= new CardTracker();
      const state = tracker.current.update(lines, sightings, Date.now());
      setCard(state.card);
      setScanCount(state.scanCount);
    },
    [catalog],
  );

  return { card, scanCount, handleRead };
}
