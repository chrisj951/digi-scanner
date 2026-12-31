import type { Collection } from '../collections/collection.ts';

export function formatCards(count: number): string {
  return count === 1 ? '1 card' : `${count} cards`;
}

/** The size of a collection, and whether it is a deck, for where `DeckIcon` can't tell that. */
export function formatSize({ isDeck, scans }: Collection): string {
  return isDeck ? `Deck, ${formatCards(scans.length)}` : formatCards(scans.length);
}
