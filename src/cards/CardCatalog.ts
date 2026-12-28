import { extractLookupKeys, toLookupKey } from './cardNumber.ts';
import type { Card } from './types.ts';

/** In-memory card list with lookups that tolerate text recognition mistakes. */
export class CardCatalog {
  private readonly cardsByKey: Map<string, Card>;

  constructor(cards: Card[]) {
    this.cardsByKey = new Map(cards.map((card) => [toLookupKey(card.number), card]));
  }

  get size(): number {
    return this.cardsByKey.size;
  }

  findByNumber(cardNumber: string): Card | undefined {
    return this.cardsByKey.get(toLookupKey(cardNumber));
  }

  /** Returns every known card whose number appears in the text, in reading order. */
  findInText(text: string): Card[] {
    return extractLookupKeys(text)
      .map((key) => this.cardsByKey.get(key))
      .filter((card) => card !== undefined);
  }
}
