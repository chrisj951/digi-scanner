import { useEffect, useState } from 'react';

import { findArts, findSavedArts } from './cardArts.ts';
import { artOf } from './cardPhoto.ts';
import type { Card } from './types.ts';

/**
 * The arts of a card in order, where 0 is the normal one. Those found the last time are there right
 * away, and new ones are added once they are found. For a card that was never looked up, there is
 * only the art it has until then.
 */
export function useCardArts(card: Pick<Card, 'number' | 'stars' | 'art'>) {
  const { number } = card;
  const [found, setFound] = useState<{ number: string; arts: number[] }>();

  useEffect(() => {
    let isShown = true;
    const add = (arts: number[] | null) => {
      if (!isShown || !arts) return;
      // Keeps those that are there already, as one of them may be on screen.
      setFound((before) => ({
        number,
        arts: before?.number === number ? [...before.arts, ...arts] : arts,
      }));
    };
    void findSavedArts(number).then(add);
    void findArts(number).then(add);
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
