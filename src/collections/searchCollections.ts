import type { Card } from '../cards/types.ts';
import type { Collection } from './collection.ts';

export type SearchResult = {
  card: Card;
  /** The collections that contain the card. */
  places: { collection: Collection; count: number }[];
};

/** Finds cards in any collection by part of their name or number. */
export function searchCollections(collections: Collection[], query: string): SearchResult[] {
  const name = query.trim().toLowerCase();
  if (!name) return [];
  const number = simplify(query);
  const matches = (card: Card) =>
    card.name.toLowerCase().includes(name) ||
    (number !== '' && simplify(card.number).includes(number));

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
      a.card.name.localeCompare(b.card.name) || a.card.number.localeCompare(b.card.number),
  );
}

/** Ignores case, dashes and spaces, so "bt1010" finds "BT1-010". */
function simplify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}
