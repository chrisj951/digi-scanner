import data from './tcgplayerCards.json' with { type: 'json' };
import savedArtNames from './tcgplayerArtNames.json' with { type: 'json' };
import savedCardPages from './tcgplayerCardPages.json' with { type: 'json' };
import savedProducts from './tcgplayerProducts.json' with { type: 'json' };
import type { Card } from './types.ts';

const sets: Record<string, string | undefined> = data.sets;
const setPages: Record<string, string | undefined> = data.setPages;
const cardSets: Record<string, string | undefined> = data.cardSets;
const cardNames: Record<string, string | undefined> = data.cardNames;
/** The pages of the limited sets, which reprint cards of all other sets. */
const limitedPages = Object.entries(data.setPages)
  .filter(([set]) => set.startsWith('LM-'))
  .map(([, page]) => page);
const artNames: Record<string, Record<string, string | undefined> | undefined> = savedArtNames;
/** The art of each product by its ID, for each card. See `docs/tcgplayer-arts.md`. */
const products = savedProducts as unknown as Record<
  string,
  Record<string, number | string | null> | undefined
>;

/** The sets that each card is sold in, by its number, as they are named in addresses. */
export type CardPages = Record<string, string[] | undefined>;

let cardPages: CardPages = savedCardPages;

/** Adds newer sets to those that came with the app. */
export function addCardPages(pages: CardPages) {
  cardPages = { ...cardPages, ...pages };
}

export function isCardPages(value: unknown): value is CardPages {
  const lists = Object.values(value ?? {});
  return (
    lists.length > 0 &&
    lists.every(
      (pages) =>
        Array.isArray(pages) && pages.length > 0 && pages.every((page) => typeof page === 'string'),
    )
  );
}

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
 * The ID of the product on TCGplayer that has an art of a card. Undefined if it is not known, or
 * newer than this version of the app. A few arts were sold several times, where the oldest counts.
 */
export function findTcgplayerProduct(number: string, art: number): string | undefined {
  return Object.entries(products[number] ?? {}).find(([, productArt]) => productArt === art)?.[0];
}

/**
 * The page on TCGplayer with all versions of a card. It searches for the name within the sets that
 * the card is sold in, as searching for the number misses most cards.
 */
export function tcgplayerUrl(card: Card): string {
  const pages = cardPages[card.number] ?? guessPages(card);
  const filter = pages.length > 0 ? `setName=${encodeURIComponent(pages.join('|'))}&` : '';
  const query = `productLineName=digimon-card-game&q=${encodeURIComponent(toTcgplayerName(card))}`;
  return `https://www.tcgplayer.com/search/digimon-card-game/product?${filter}${query}`;
}

/** For cards that are newer than the list. None means all sets. */
function guessPages(card: Card): string[] {
  const set = findTcgplayerSet(card);
  const page = set && setPages[set];
  return page ? [page, ...limitedPages] : [];
}
