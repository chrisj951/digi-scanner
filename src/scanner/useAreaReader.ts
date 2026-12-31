import { useCallback, useEffect, useRef } from 'react';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import { AreaReader, type Mark } from './AreaReader.ts';
import type { Thumbnail } from './types.ts';

type Detection = { card: Card | null; scanCount: number };

/** Reports what is found on each scanned card, once per scan. It only watches the scanning. */
export function useAreaReader<T>(
  /** Has to stay the same. */
  mark: Mark<T>,
  catalog: CardCatalog | null,
  { card, scanCount }: Detection,
  onFound: (card: Card, found: T) => void,
) {
  const latest = useRef({ card, onFound });
  useEffect(() => {
    latest.current = { card, onFound };
  });

  const reader = useRef<AreaReader<T> | null>(null);
  useEffect(() => {
    reader.current = catalog && new AreaReader(catalog, mark);
  }, [catalog, mark]);

  const report = useCallback((found: T | null = null) => {
    const { card, onFound } = latest.current;
    if (card && found !== null) onFound(card, found);
  }, []);

  useEffect(() => {
    report(reader.current?.handleCard(card, scanCount, Date.now()));
  }, [card, scanCount, report]);

  const handleThumbnail = useCallback((thumbnail: Thumbnail) => {
    reader.current?.handleThumbnail(thumbnail, Date.now());
  }, []);

  const handleArea = useCallback(
    (text: string, area: Uint8Array) => {
      report(reader.current?.handleArea(text, area, Date.now()));
    },
    [report],
  );

  return { handleArea, handleThumbnail };
}
