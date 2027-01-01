import { extractLookupKeys, setOf, toLookupKey } from './cardNumber.ts';
import { createCardMatcher, createCardRanker } from './cardSearch.ts';
import { findNativeKeywords } from './keywords.ts';
import { compareNewestFirst, compareSetNames } from './setOrder.ts';
import type { Card, CardDetails, ListedCard } from './types.ts';

/** In-memory card list with lookups that tolerate text recognition mistakes. */
export class CardCatalog {
  private readonly cardsByKey = new Map<string, Card>();
  private readonly detailsByKey = new Map<string, CardDetails>();
  private readonly newestFirst: Card[];

  constructor(cards: ListedCard[]) {
    for (const { number, name, details } of cards) {
      const key = toLookupKey(number);
      // Without the details, as these cards end up in saved collections.
      this.cardsByKey.set(key, { number, name });
      if (details) this.detailsByKey.set(key, details);
    }
    // Sorted only once, as searches run while typing.
    this.newestFirst = this.cards.sort(compareNewestFirst);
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

  /** Every trait that a card has, sorted. */
  get traits(): string[] {
    return this.listAll(({ traits }) => traits);
  }

  /** Every keyword that is named on a card, sorted. */
  get keywords(): string[] {
    return this.listAll(({ keywords }) => keywords);
  }

  /** Every keyword that some card itself always has, sorted. */
  get nativeKeywords(): string[] {
    return this.listAll(findNativeKeywords);
  }

  /** Every set that a card is from, sorted so that BT2 comes before BT10. */
  get sets(): string[] {
    return [...new Set(this.cards.map((card) => setOf(card.number)))].sort(compareSetNames);
  }

  private listAll(read: (details: CardDetails) => string[]): string[] {
    return [...new Set([...this.detailsByKey.values()].flatMap(read))].sort();
  }

  /** Finds cards by part of their name or number, sorted by name and then number. */
  search(query: string): Card[] {
    // Plain comparisons, as localeCompare is slow on a list of thousands of cards.
    const compare = (a: string, b: string) => Number(a > b) - Number(a < b);
    return this.cards
      .filter(createCardMatcher(query))
      .sort((a, b) => compare(a.name, b.name) || compare(a.number, b.number));
  }

  /** Finds cards by anything known about them, newest set and highest number first. */
  findAll(matches: (card: Card, details?: CardDetails) => boolean): Card[] {
    return this.newestFirst.filter((card) => matches(card, this.findDetails(card.number)));
  }

  /**
   * Finds cards by their name, number or text, best match first. Equally good ones are in the
   * order of `findAll`, which an empty query leaves as it is.
   */
  searchAll(query: string, matches: (card: Card, details?: CardDetails) => boolean): Card[] {
    if (query.trim() === '') return this.findAll(matches);
    const rank = createCardRanker(query);
    const ranks = new Map<Card, number>();
    return this.findAll((card, details) => {
      const cardRank = matches(card, details) ? rank(card, details) : undefined;
      if (cardRank === undefined) return false;
      ranks.set(card, cardRank);
      return true;
    }).sort((a, b) => ranks.get(a)! - ranks.get(b)!);
  }

  /** Returns every known card whose number appears in the text, in reading order. */
  findInText(text: string): Card[] {
    return extractLookupKeys(text)
      .map((key) => this.cardsByKey.get(key))
      .filter((card) => card !== undefined);
  }
}
