import { useCallback, useRef, useState } from 'react';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import { CardTracker } from './CardTracker.ts';
import { PlacementDetector } from './PlacementDetector.ts';
import type { TextLine, Thumbnail } from './types.ts';

/** Feed it recognized text and thumbnails; it reports the card in view and counts new cards. */
export function useCardIdentifier(catalog: CardCatalog | null) {
  const [card, setCard] = useState<Card | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const tracker = useRef<CardTracker | null>(null);
  const placements = useRef<PlacementDetector | null>(null);

  const handleThumbnail = useCallback((thumbnail: Thumbnail) => {
    placements.current ??= new PlacementDetector();
    placements.current.update(thumbnail, Date.now());
  }, []);

  const handleRead = useCallback(
    (lines: TextLine[]) => {
      if (!catalog) return;
      const sightings = lines.flatMap((line) =>
        catalog.findInText(line.text).map((found) => ({ card: found, line })),
      );
      tracker.current ??= new CardTracker();
      placements.current ??= new PlacementDetector();
      const state = tracker.current.update(sightings, placements.current.scene, Date.now());
      setCard(state.card);
      setScanCount(state.scanCount);
    },
    [catalog],
  );

  return { card, scanCount, handleRead, handleThumbnail };
}
