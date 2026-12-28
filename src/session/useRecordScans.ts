import { useEffect, useRef, type Dispatch } from 'react';

import type { Card } from '../cards/types.ts';
import type { ScanSessionAction } from './scanSession.ts';

type Detection = {
  /** The card in view, or null. */
  card: Card | null;
  /** How many cards were detected so far. */
  scanCount: number;
};

/** Adds newly detected cards to the session, unless paused. */
export function useRecordScans(
  { card, scanCount }: Detection,
  dispatch: Dispatch<ScanSessionAction>,
  isPaused: boolean,
) {
  const last = useRef<Detection>({ card: null, scanCount: 0 });

  useEffect(() => {
    if (!card) return;
    const previous = last.current;
    last.current = { card, scanCount };
    if (isPaused) return;

    if (scanCount > previous.scanCount) {
      dispatch({ type: 'scanned', card });
    } else if (previous.card && card.number !== previous.card.number) {
      // Without a new scan, the last one turned out to be a different card.
      dispatch({ type: 'corrected', from: previous.card, to: card });
    }
  }, [card, scanCount, dispatch, isPaused]);
}
