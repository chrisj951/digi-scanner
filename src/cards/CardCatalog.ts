import { extractLookupKeys, setOf, toLookupKey } from './cardNumber.ts';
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

  /** Every trait that a card has, sorted. */
  get traits(): string[] {
    return this.listAll(({ traits }) => traits);
  }

  /** Every keyword that is named on a card, sorted. */
  get keywords(): string[] {
    return this.listAll(({ keywords }) => keywords);
  }

  /** Every set that a card is from, sorted so that BT2 comes before BT10. */
  get sets(): string[] {
    const sortKey = (set: string) => set.replace(/\d+/, (digits) => digits.padStart(4, '0'));
    const compare = (a: string, b: string) => Number(a > b) - Number(a < b);
    return [...new Set(this.cards.map((card) => setOf(card.number)))].sort((a, b) =>
      compare(sortKey(a), sortKey(b)),
    );
  }

  private listAll(read: (details: CardDetails) => string[]): string[] {
    return [...new Set([...this.detailsByKey.values()].flatMap(read))].sort();
  }

  /** Finds cards by part of their name or number, sorted by name and then number. */
  search(query: string): Card[] {
    return this.findAll(createCardMatcher(query));
  }

  /** Finds cards by anything known about them, sorted by name and then number. */
  findAll(matches: (card: Card, details?: CardDetails) => boolean): Card[] {
    // Plain comparisons, as localeCompare is slow on a list of thousands of cards.
    const compare = (a: string, b: string) => Number(a > b) - Number(a < b);
    return this.cards
      .filter((card) => matches(card, this.findDetails(card.number)))
      .sort((a, b) => compare(a.name, b.name) || compare(a.number, b.number));
  }

  /** Returns every known card whose number appears in the text, in reading order. */
  findInText(text: string): Card[] {
    return extractLookupKeys(text)
      .map((key) => this.cardsByKey.get(key))
      .filter((card) => card !== undefined);
  }
}
