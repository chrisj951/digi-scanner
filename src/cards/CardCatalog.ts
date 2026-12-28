import { extractLookupKeys, toLookupKey } from './cardNumber.ts';
import { createCardMatcher } from './cardSearch.ts';
import type { Card, CardDetails, ListedCard } from './types.ts';

/** In-memory card list with lookups that tolerate text recognition mistakes. */
export class CardCatalog {
  private readonly cardsByKey = new Map<string, Card>();
  private readonly detailsByKey = new Map<string, CardDetails>();

  constructor(cards: ListedCard[]) {
    for (const { number, name, details } of cards) {
      const key = toLookupKey(number);
      // Without the details, as these cards end up in saved collections.
      this.cardsByKey.set(key, { number, name });
      if (details) this.detailsByKey.set(key, details);
    }
  }

  get size(): number {
    return this.cardsByKey.size;
  }

  /** Every known card. */
  get cards(): Card[] {
    return [...this.cardsByKey.values()];
  }

  findByNumber(cardNumber: string): Card | undefined {
    return this.cardsByKey.get(toLookupKey(cardNumber));
  }

  /**
   * What is printed on a card. Undefined if the card is unknown, or if the list
   * was saved by an older app version and could not be downloaded again yet.
   */
  findDetails(cardNumber: string): CardDetails | undefined {
    return this.detailsByKey.get(toLookupKey(cardNumber));
  }

  /** Finds cards by part of their name or number, sorted by name and then number. */
  search(query: string): Card[] {
    // Plain comparisons, as localeCompare is slow on a list of thousands of cards.
    const compare = (a: string, b: string) => Number(a > b) - Number(a < b);
    return this.cards
      .filter(createCardMatcher(query))
      .sort((a, b) => compare(a.name, b.name) || compare(a.number, b.number));
  }

  /** Returns every known card whose number appears in the text, in reading order. */
  findInText(text: string): Card[] {
    return extractLookupKeys(text)
      .map((key) => this.cardsByKey.get(key))
      .filter((card) => card !== undefined);
  }
}
