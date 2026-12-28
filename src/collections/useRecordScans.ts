import { useEffect, useRef, useState } from 'react';

import type { Card } from '../cards/types.ts';
import type { CollectionChange } from './collection.ts';

type Detection = {
  /** The card in view, or null. */
  card: Card | null;
  /** How many cards were detected so far. */
  scanCount: number;
};

/**
 * Adds newly detected cards to a collection. When scanning continues on an
 * existing stack, its top card is usually in view and detected first. That one
 * is already in the collection, so it is not added again.
 */
export function useRecordScans(
  { card, scanCount }: Detection,
  topCard: Card | null,
  onChange: (change: CollectionChange) => void,
) {
  const [initialTopCard] = useState(topCard);
  const last = useRef({ card: null as Card | null, scanCount: 0, wasSkipped: false });
  const latestOnChange = useRef(onChange);
  useEffect(() => {
    latestOnChange.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!card) return;
    const previous = last.current;
    const isNew = scanCount > previous.scanCount;
    const isSameCard = card.number === previous.card?.number;
    if (!isNew && isSameCard) return;

    const isSkipped = previous.scanCount === 0 && card.number === initialTopCard?.number;
    last.current = { card, scanCount, wasSkipped: isSkipped };
    if (isSkipped) return;

    if (isNew || previous.wasSkipped) latestOnChange.current({ type: 'scanned', card });
    // Without a new scan, the last one turned out to be a different card.
    else latestOnChange.current({ type: 'corrected', from: previous.card!, to: card });
  }, [card, scanCount, initialTopCard]);
}
