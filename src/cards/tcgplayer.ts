import data from './tcgplayerCards.json' with { type: 'json' };
import savedArtNames from './tcgplayerArtNames.json' with { type: 'json' };
import type { Card } from './types.ts';

const sets: Record<string, string | undefined> = data.sets;
const setPages: Record<string, string | undefined> = data.setPages;
const cardSets: Record<string, string | undefined> = data.cardSets;
const cardNames: Record<string, string | undefined> = data.cardNames;
const artNames: Record<string, Record<string, string | undefined> | undefined> = savedArtNames;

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

/**
 * What TCGplayer calls an art of a card, such as "Omnimon ACE (Textured)". Undefined if it is not
 * known which of its products has the art.
 */
export function findTcgplayerArtName(number: string, art: number): string | undefined {
  return artNames[number]?.[art];
}

/**
 * The page on TCGplayer with all versions of a card. It searches for the name within the set, as
 * searching for the number misses most cards.
 */
export function tcgplayerUrl(card: Card): string {
  const set = findTcgplayerSet(card);
  const page = (set && setPages[set]) ?? 'product';
  const query = `productLineName=digimon-card-game&q=${encodeURIComponent(toTcgplayerName(card))}`;
  return `https://www.tcgplayer.com/search/digimon-card-game/${page}?${query}`;
}
