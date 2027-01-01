import { createTextMatcher } from './cardFilter.ts';
import { toTcgplayerName } from './tcgplayer.ts';
import type { Card, CardDetails } from './types.ts';

/**
 * Tells whether a card's name, here or on TCGplayer, or its number contains the query. An empty
 * query matches nothing.
 */
export function createCardMatcher(query: string): (card: Card) => boolean {
  const name = query.trim().toLowerCase();
  if (!name) return () => false;
  const number = simplify(query);
  return (card) =>
    card.name.toLowerCase().includes(name) ||
    toTcgplayerName(card).toLowerCase().includes(name) ||
    (number !== '' && simplify(card.number).includes(number));
}

/**
 * Ranks cards by how well they match a query, where 0 is best: those with the closest name come
 * first, then those with a matching number, and then those that only have the query in their text.
 * The ranker returns undefined for cards that don't match. The query must not be empty.
 */
export function createCardRanker(
  query: string,
): (card: Card, details?: CardDetails) => number | undefined {
  const part = query.trim().toLowerCase();
  const matchesNameOrNumber = createCardMatcher(query);
  const matchesText = createTextMatcher(query);
  return (card, details) => {
    if (matchesNameOrNumber(card)) {
      return Math.min(rankName(card.name, part), rankName(toTcgplayerName(card), part));
    }
    return details && matchesText(details) ? 5 : undefined;
  };
}

/** The part must be in lower case. */
function rankName(name: string, part: string): number {
  const lower = name.toLowerCase();
  if (lower === part) return 0;
  if (lower.startsWith(part)) return 1;
  // The start of a later word, as in "Omnimon (X Antibody)".
  if (lower.includes(` ${part}`) || lower.includes(`(${part}`)) return 2;
  return lower.includes(part) ? 3 : 4;
}

/** Ignores case, dashes and spaces, so "bt1010" finds "BT1-010". */
function simplify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}
