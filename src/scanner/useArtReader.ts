import { useEffect, useState } from 'react';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import { loadKnownArts } from './knownArtsStore.ts';
import { artMark } from './marks.ts';
import { hasKnownArts } from './recognizeArt.ts';
import { useAreaReader } from './useAreaReader.ts';

/**
 * Reports which arts a scanned card looks like. The card always comes first: only once it is
 * scanned, and only if it is one of the cards with known arts, does `readsArt` turn on, until
 * the art is known. So this takes no time from scanning any other card.
 */
export function useArtReader(
  catalog: CardCatalog | null,
  detection: { card: Card | null; scanCount: number },
  onArt: (card: Card, arts: number[]) => void,
) {
  const { card, scanCount } = detection;
  useEffect(() => void loadKnownArts(), []);
  const [finishedScan, setFinishedScan] = useState<string | null>(null);
  const scan = `${scanCount} ${card?.number}`;

  const { handleArea, handleThumbnail } = useAreaReader(
    artMark,
    catalog,
    detection,
    (scanned, arts) => {
      setFinishedScan(scan);
      onArt(scanned, arts);
    },
  );
  const readsArt = card !== null && hasKnownArts(card.number) && scan !== finishedScan;
  return { readsArt, handleArea, handleThumbnail };
}
