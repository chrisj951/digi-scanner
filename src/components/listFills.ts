import type { Collection } from '../collections/collection.ts';
import { findFills, type FillSource } from '../collections/ownership.ts';

type Fill = { label: string; onPress: () => void };

/** What can be done if one of these copies of a card in a deck has no card, or nothing. */
export function listFills(
  collections: Collection[],
  deck: Collection,
  scanIds: number[],
  fill: (deckId: string, scanId: number, source: FillSource) => void,
): Fill[] {
  const fills = findFills(collections, deck, scanIds);
  if (!fills) return [];
  const option = (label: string, source: FillSource): Fill => ({
    label,
    onPress: () => fill(deck.id, fills.scanId, source),
  });
  return [
    ...fills.places.map(({ id, name }) => option(`Take from ${name}`, { type: 'collection', id })),
    ...fills.decks.map(({ id, name }) => option(`Move from ${name}`, { type: 'deck', id })),
    option('Add a card I bought', { type: 'new' }),
  ];
}
