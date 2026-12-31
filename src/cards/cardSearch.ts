import { toTcgplayerName } from './tcgplayer.ts';
import type { Card } from './types.ts';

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

/** Ignores case, dashes and spaces, so "bt1010" finds "BT1-010". */
function simplify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}
