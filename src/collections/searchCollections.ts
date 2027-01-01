import { artOf } from '../cards/cardPhoto.ts';
import { createCardMatcher } from '../cards/cardSearch.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import type { Collection, Scan } from './collection.ts';

/** A collection that contains a card, and its copies there. */
export type Place = { collection: Collection; scans: Scan[] };

export type SearchResult = {
  card: Card;
  /** The collections that contain the card. */
  places: Place[];
};

/** How many of these copies of a card have each art, in order, where 0 is the normal one. */
export function countArts(scans: Scan[]) {
  const counts = new Map<number, number>();
  for (const { card } of scans) {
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
    for (const scan of collection.scans) {
      const { card } = scan;
      if (!matches(card)) continue;
      const result = results.get(card.number) ?? { card, places: [] };
      results.set(card.number, result);
      const place = result.places.find((other) => other.collection === collection);
      if (place) place.scans.push(scan);
      else result.places.push({ collection, scans: [scan] });
    }
  }
  return sortResults([...results.values()]);
}

export function sortResults(results: SearchResult[]): SearchResult[] {
  return [...results].sort(
    (a, b) =>
      toTcgplayerName(a.card).localeCompare(toTcgplayerName(b.card)) ||
      a.card.number.localeCompare(b.card.number),
  );
}
