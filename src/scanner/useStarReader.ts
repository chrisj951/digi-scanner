import { useCallback, useEffect, useRef } from 'react';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import { countStars } from './countStars.ts';
import type { StarArea } from './readStarArea.ts';
import { StarReader } from './StarReader.ts';

type Detection = { card: Card | null; scanCount: number };

/**
 * Finds out how many stars each scanned card has, and reports it once per scan. It only watches
 * which card was scanned, so it can't influence the scanning.
 */
export function useStarReader(
  catalog: CardCatalog | null,
  detection: Detection,
  onStars: (card: Card, stars: number) => void,
) {
  const latest = useRef({ catalog, detection, onStars });
  useEffect(() => {
    latest.current = { catalog, detection, onStars };
  });
  const reader = useRef<StarReader | null>(null);

  /** Receives the area with the stars of a card, and the text that was read as its number. */
  return useCallback((text: string, area: StarArea) => {
    const { catalog, detection, onStars } = latest.current;
    const { card, scanCount } = detection;
    if (!catalog || !card) return;
    reader.current ??= new StarReader();
    // A misread card is corrected without counting it again.
    const scan = `${scanCount} ${card.number}`;
    if (!reader.current.needs(scan)) return;
    if (!catalog.findInText(text).some(({ number }) => number === card.number)) return;
    const stars = reader.current.update(scan, countStars(area));
    if (stars !== null) onStars(card, stars);
  }, []);
}
