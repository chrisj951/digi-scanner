import { useCallback, useEffect, useRef } from 'react';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card, Stars } from '../cards/types.ts';
import type { StarArea } from './readStarArea.ts';
import { StarReader } from './StarReader.ts';
import type { Thumbnail } from './types.ts';

type Detection = { card: Card | null; scanCount: number };

/** Reports how many stars each scanned card has, or that it has "SP", once per scan. It only watches the scanning. */
export function useStarReader(
  catalog: CardCatalog | null,
  { card, scanCount }: Detection,
  onStars: (card: Card, stars: Stars) => void,
) {
  const latest = useRef({ card, onStars });
  useEffect(() => {
    latest.current = { card, onStars };
  });

  const reader = useRef<StarReader | null>(null);
  useEffect(() => {
    reader.current = catalog && new StarReader(catalog);
  }, [catalog]);

  const report = useCallback((stars: Stars | null = null) => {
    const { card, onStars } = latest.current;
    if (card && stars !== null) onStars(card, stars);
  }, []);

  useEffect(() => {
    report(reader.current?.handleCard(card, scanCount, Date.now()));
  }, [card, scanCount, report]);

  const handleThumbnail = useCallback((thumbnail: Thumbnail) => {
    reader.current?.handleThumbnail(thumbnail, Date.now());
  }, []);

  const handleStarArea = useCallback(
    (text: string, area: StarArea) => {
      report(reader.current?.handleArea(text, area, Date.now()));
    },
    [report],
  );

  return { handleStarArea, handleThumbnail };
}
