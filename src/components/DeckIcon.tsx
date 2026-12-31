import { useMemo } from 'react';

import { useCardCatalog } from '../cards/useCardCatalog.ts';
import type { Collection } from '../collections/collection.ts';
import { findDeckColor } from '../collections/deckColors.ts';
import { DeckBox } from './DeckBox';

type Props = { deck: Pick<Collection, 'scans' | 'deckColor'> };

/** Marks a deck, in the color of its box. */
export function DeckIcon({ deck: { scans, deckColor } }: Props) {
  const catalogState = useCardCatalog();
  const catalog = catalogState.status === 'ready' ? catalogState.catalog : null;
  const color = useMemo(
    () => findDeckColor({ scans, deckColor }, (number) => catalog?.findDetails(number)),
    [scans, deckColor, catalog],
  );
  return <DeckBox color={color} />;
}
