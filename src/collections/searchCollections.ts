import { artOf } from '../cards/cardPhoto.ts';
import { createCardMatcher } from '../cards/cardSearch.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { findPositions, type Collection } from './collection.ts';

/** A collection that contains a card, and how many copies. */
export type Place = { collection: Collection; count: number };

export type SearchResult = {
  card: Card;
  /** The collections that contain the card. */
  places: Place[];
};

/** Finds the collections and decks that contain a card in any art. */
export function findPlaces(collections: Collection[], cardNumber: string): Place[] {
  return collections
    .map((collection) => ({ collection, count: findPositions(collection, cardNumber).length }))
    .filter(({ count }) => count > 0);
}

/** How many copies of a card a collection has of each art, in order, where 0 is the normal one. */
export function countArts({ scans }: Collection, cardNumber: string) {
  const counts = new Map<number, number>();
  for (const { card } of scans) {
    if (card.number !== cardNumber) continue;
    const art = artOf(card);
    counts.set(art, (counts.get(art) ?? 0) + 1);
  }
  return [...counts].map(([art, count]) => ({ art, count })).sort((a, b) => a.art - b.art);
}

/** Finds cards in any collection by part of their name or number. */
export function searchCollections(collections: Collection[], query: string): SearchResult[] {
  const matches = createCardMatcher(query);
  const results = new Map<string, SearchResult>();
  for (const collection of collections) {
    for (const { card } of collection.scans) {
      if (!matches(card)) continue;
      const result = results.get(card.number) ?? { card, places: [] };
      results.set(card.number, result);
      const place = result.places.find((other) => other.collection === collection);
      if (place) place.count += 1;
      else result.places.push({ collection, count: 1 });
    }
  }
  return [...results.values()].sort(
    (a, b) =>
      toTcgplayerName(a.card).localeCompare(toTcgplayerName(b.card)) ||
      a.card.number.localeCompare(b.card.number),
  );
}
