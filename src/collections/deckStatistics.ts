import { CARD_COLORS, type CardColor, type CardDetails, type CardType } from '../cards/types.ts';
import type { Collection } from './collection.ts';

/** How many cards share a value. Null stands for the cards that don't have one. */
export type Tally<T> = { value: T; count: number };

/** Counts copies, not different cards. Leaves out Digi-Eggs, which are a small deck of their own. */
export type DeckStatistics = {
  /** The cards that are counted below. */
  cardCount: number;
  /** Cards without details, of which nothing is known. */
  unknownCount: number;
  /** Only the types that are in the deck, except that the first three are always listed. */
  types: Tally<CardType>[];
  /** Levels of the Digimon, including dual cards, from the lowest to the highest in the deck. */
  levels: Tally<number | null>[];
  /** Cards with several colors count for each of them. */
  colors: Tally<CardColor>[];
  /** Play costs, or use costs for options, from the lowest to the highest in the deck. */
  costs: Tally<number | null>[];
};

const MAIN_TYPES: CardType[] = ['Digimon', 'Tamer', 'Option'];

export function readStatistics(
  { scans }: Pick<Collection, 'scans'>,
  findDetails: (cardNumber: string) => CardDetails | undefined,
): DeckStatistics {
  const all = scans.map(({ card }) => findDetails(card.number));
  const known = all.filter((details) => details !== undefined);
  const cards = known.filter(({ type }) => type !== 'Digi-Egg');
  const digimon = cards.filter(({ type }) => type === 'Digimon' || type === 'Dual');
  const dualCount = cards.filter(({ type }) => type === 'Dual').length;
  return {
    cardCount: cards.length,
    unknownCount: all.length - known.length,
    types: [
      ...MAIN_TYPES.map((value) => ({
        value,
        count: cards.filter(({ type }) => type === value).length,
      })),
      ...(dualCount > 0 ? [{ value: 'Dual' as const, count: dualCount }] : []),
    ],
    levels: tallyRange(digimon.map(({ level }) => level)),
    colors: CARD_COLORS.map((value) => ({
      value,
      count: cards.filter(({ colors }) => colors.includes(value)).length,
    })).filter(({ count }) => count > 0),
    costs: tallyRange(cards.map(({ playCost }) => playCost)),
  };
}

/** Includes the numbers in between that no card has, so that gaps in the curve can be seen. */
function tallyRange(values: (number | undefined)[]): Tally<number | null>[] {
  const numbers = values.filter((value) => value !== undefined);
  const lowest = Math.min(...numbers);
  const tallies: Tally<number | null>[] =
    numbers.length === 0
      ? []
      : Array.from({ length: Math.max(...numbers) - lowest + 1 }, (_, i) => ({
          value: lowest + i,
          count: numbers.filter((value) => value === lowest + i).length,
        }));
  const missing = values.length - numbers.length;
  return missing > 0 ? [...tallies, { value: null, count: missing }] : tallies;
}
