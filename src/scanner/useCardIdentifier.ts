import { useCallback, useRef, useState } from 'react';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import { CardTracker, type ScanState } from './CardTracker.ts';
import { PlacementDetector } from './PlacementDetector.ts';
import type { TextLine, Thumbnail } from './types.ts';

/** Feed it recognized text and thumbnails; it reports the card in view and counts new cards. */
export function useCardIdentifier(catalog: CardCatalog | null) {
  const [card, setCard] = useState<Card | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const tracker = useRef<CardTracker | null>(null);
  const placements = useRef<PlacementDetector | null>(null);

  const show = useCallback((state: ScanState) => {
    setCard(state.card);
    setScanCount(state.scanCount);
  }, []);

  const handleThumbnail = useCallback(
    (thumbnail: Thumbnail) => {
      const now = Date.now();
      placements.current ??= new PlacementDetector();
      placements.current.update(thumbnail, now);
      if (tracker.current) show(tracker.current.updateScene(placements.current.scene, now));
    },
    [show],
  );

  const handleRead = useCallback(
    (lines: TextLine[]) => {
      if (!catalog) return;
      const sightings = lines.flatMap((line) =>
        catalog.findInText(line.text).map((found) => ({ card: found, line })),
      );
      tracker.current ??= new CardTracker();
      placements.current ??= new PlacementDetector();
      show(tracker.current.update(sightings, placements.current.scene, Date.now()));
    },
    [catalog, show],
  );

  return { card, scanCount, handleRead, handleThumbnail };
}
