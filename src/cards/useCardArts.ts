import { useEffect, useState } from 'react';

import { findArts } from './cardArts.ts';
import { artOf } from './cardPhoto.ts';
import type { Card } from './types.ts';

/**
 * The arts of a card in order, where 0 is the normal one. While the others are being looked up,
 * that is only the art the card has.
 */
export function useCardArts(card: Pick<Card, 'number' | 'stars' | 'art'>) {
  const { number } = card;
  const [found, setFound] = useState<{ number: string; arts: number[] }>();

  useEffect(() => {
    let isShown = true;
    void findArts(number).then((arts) => {
      if (isShown) setFound({ number, arts });
    });
    return () => {
      isShown = false;
    };
  }, [number]);

  // What was found for another card doesn't count.
  const foundArts = found?.number === number ? found.arts : null;
  // The card's own art may not be found, such as when offline.
  const arts = [...new Set([...(foundArts ?? []), artOf(card)])].sort((a, b) => a - b);
  return { arts, isLoading: !foundArts };
}
