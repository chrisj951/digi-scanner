import { artOf } from '../cards/cardPhoto.ts';
import { CARD_COLORS, type Card, type CardDetails, type CardType } from '../cards/types.ts';

/** Dual cards count as Digimon. */
const TYPE_RANKS: Record<CardType, number> = {
  'Digi-Egg': 0,
  Digimon: 1,
  Dual: 1,
  Tamer: 2,
  Option: 3,
};
const UNKNOWN_TYPE_RANK = 4;

/**
 * Sorts by type, then Digimon by level, then by color, card number and art. Digimon without a
 * level come after the others, and cards without details at the very end. Copies keep their order.
 */
export function sortCards<T extends { card: Card }>(
  items: T[],
  findDetails: (cardNumber: string) => CardDetails | undefined,
): T[] {
  return items
    .map((item) => ({ item, key: toSortKey(item.card, findDetails(item.card.number)) }))
    .sort((a, b) => compareKeys(a.key, b.key))
    .map(({ item }) => item);
}

type SortKey = [type: number, level: number, colors: string, cardNumber: string, art: number];

function toSortKey(card: Card, details: CardDetails | undefined): SortKey {
  const typeRank = details ? TYPE_RANKS[details.type] : UNKNOWN_TYPE_RANK;
  const isDigimon = typeRank === TYPE_RANKS.Digimon;
  return [
    typeRank,
    isDigimon ? (details?.level ?? Infinity) : 0,
    // By main color, with cards of only that color before those that have a second one.
    (details?.colors ?? []).map((color) => CARD_COLORS.indexOf(color)).join(''),
    // Padded, so that BT2 comes before BT10.
    card.number.replace(/\d+/g, (digits) => digits.padStart(4, '0')),
    artOf(card),
  ];
}

function compareKeys(a: SortKey, b: SortKey): number {
  const index = a.findIndex((value, i) => value !== b[i]);
  if (index === -1) return 0;
  return a[index] < b[index] ? -1 : 1;
}
