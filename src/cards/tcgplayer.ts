import data from './tcgplayerCards.json';
import type { Card } from './types.ts';

const sets: Record<string, string | undefined> = data.sets;
const cardSets: Record<string, string | undefined> = data.cardSets;
const cardNames: Record<string, string | undefined> = data.cardNames;

/**
 * The code of the set that TCGplayer sells a card in, for example "BT-17" for
 * "BT17-007". Undefined for sets that are newer than the list.
 */
export function findTcgplayerSet({ number }: Card): string | undefined {
  return cardSets[number] ?? sets[number.split('-')[0]];
}

/** A card's name on TCGplayer, which for example adds "ACE". */
export function toTcgplayerName({ number, name }: Card): string {
  return cardNames[number] ?? name;
}
