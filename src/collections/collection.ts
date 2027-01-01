import { artOf, photoIdOf } from '../cards/cardPhoto.ts';
import type { Card, Stars } from '../cards/types.ts';
import type { DeckColor } from './deckColors.ts';

/** One physical card in a stack. */
export type Scan = {
  id: number;
  card: Card;
  /**
   * When the card was added to a deck without scanning it. It is then not an owned card itself, but
   * needs one from a collection (`ownership.ts`). Missing for cards that lie in the stack.
   */
  plannedAt?: number;
  /** The collection that the card for it was taken from, if there was one. */
  takenFromId?: string;
  /**
   * No card lies in the deck for this copy, even if a collection has one by now. Missing for a copy
   * that was just added, until `recordHeld` finds out.
   */
  isMissing?: true;
  /** The art of the card that lies in the deck for this copy, if it is another one. */
  heldArt?: number;
  /** The copy without a card that this one took the place of when it was scanned. */
  fills?: Scan;
};

/** A labeled physical stack of cards, which may be used as a deck. */
export type Collection = {
  id: string;
  name: string;
  /** Every card in order, so a scan's position is its place in the stack. */
  scans: Scan[];
  /** The card scanned last. It stays selected even if its scans are removed. */
  lastScanned: Card | null;
  nextScanId: number;
  /**
   * Decks have rules and are listed without their order, but keep it. All cards of other
   * collections are owned. Missing in older data.
   */
  isDeck?: boolean;
  /**
   * The color of the box the deck is in, if one was picked.
   * `findDeckColor` has the color that is shown.
   */
  deckColor?: DeckColor;
  /**
   * The scan whose card was picked as the picture of the collection. It may have been removed since.
   * `findPrimaryCard` has the picture that is shown.
   */
  primaryScanId?: number;
};

/** Finds copies of a card, where another art is another card. */
const isCopyOf = (card: Card | null) => (scan: Scan) =>
  card !== null && photoIdOf(scan.card) === photoIdOf(card);

/**
 * Cards are only ever added on top, as anywhere else would no longer match the
 * physical stack.
 */
export type CollectionChange =
  | { type: 'renamed'; name: string }
  /** The cards of the deck were put in a collection, which has them from now on. */
  | { type: 'cardsMovedOut'; toId: string }
  /** Without a color, it depends on the cards again. */
  | { type: 'deckColorPicked'; color?: DeckColor }
  /** Continues from the card that is on top now, if any. */
  | { type: 'scanningStarted'; topCard: Card | null }
  /** With a time, it was added by name instead. That only matters in a deck. */
  | {
      type: 'scanned';
      card: Card;
      plannedAt?: number;
      takenFromId?: string;
      heldArt?: number;
      /** It came from another deck, as one more copy, and not for one that this deck misses. */
      isMoved?: true;
    }
  /** The last scan turned out to be a different card. */
  | { type: 'corrected'; from: Card; to: Card }
  /** The stars on the last scan were counted, which takes longer than reading its number. */
  | { type: 'starsCounted'; card: Card; stars: Stars }
  /**
   * The art of the last scan was recognized, as one of several that look the same. The first of
   * them is used, unless the card already has another one.
   */
  | { type: 'artRecognized'; card: Card; arts: number[] }
  /** Adds another copy of the last scanned card. */
  | { type: 'copyAdded' }
  /** Undoing a scan, such as of a misread card, leaves the copy whose place it took. */
  | { type: 'removed'; scanId: number; isUndone?: true }
  /** The card for this copy was moved to another deck. The copy stays, and waits for a card. */
  | { type: 'movedOut'; scanId: number; now: number }
  /**
   * Another art was picked for these scans, where 0 is the normal one. They keep their places. Use
   * `exchangeArt` for copies in a deck whose card has another art.
   */
  | { type: 'artSwapped'; scanIds: number[]; art: number }
  /** The card was picked as the picture of the collection. */
  | { type: 'primaryPicked'; scanId: number };

/** Creates a collection of the given cards, starting at the bottom of the stack. */
export function createCollection(
  id: string,
  name: string,
  cards: Card[] = [],
  isDeck = false,
  /** When the cards were added to a deck, unless they lie in it. */
  plannedAt?: number,
  /** The collection that they are taken from. */
  takenFromId?: string,
): Collection {
  return {
    id,
    name,
    scans: cards.map((card, index) => ({
      id: index + 1,
      card,
      ...(isDeck && plannedAt !== undefined && { plannedAt, ...(takenFromId && { takenFromId }) }),
    })),
    lastScanned: cards.at(-1) ?? null,
    nextScanId: cards.length + 1,
    ...(isDeck && { isDeck }),
  };
}

/** Adds a collection, or replaces the one with the same id. Its name stays unique. */
export function putCollection(collections: Collection[], added: Collection): Collection[] {
  const takenNames = collections
    .filter(({ id }) => id !== added.id)
    .map(({ name }) => name.toLowerCase());
  let name = added.name;
  for (let copy = 2; takenNames.includes(name.toLowerCase()); copy++) {
    name = `${added.name} (${copy})`;
  }
  const named = { ...added, name };
  return collections.some(({ id }) => id === added.id)
    ? collections.map((collection) => (collection.id === added.id ? named : collection))
    : [...collections, named];
}

/** Gives a card another art, but keeps its stars, as they were seen on it. */
export function withArt({ number, name, stars }: Card, art: number): Card {
  const scanned = { number, name, ...(stars && { stars }) };
  return artOf(scanned) === art ? scanned : { ...scanned, art };
}

/** The card that lies in a stack for a scan, which may have another art than a deck asks for. */
export const ownedCardOf = ({ card, plannedAt, heldArt }: Scan): Card =>
  plannedAt === undefined && heldArt !== undefined ? withArt(card, heldArt) : card;

/** The copy of a deck without a card that a scanned one is for. Any art will do. */
export function findMissingCopy(scans: Scan[], card: Card): Scan | undefined {
  const missing = scans.filter((scan) => scan.isMissing && scan.card.number === card.number);
  return missing.find(isCopyOf(card)) ?? missing[0];
}

/** What a copy in a deck becomes if its card leaves, while the deck should still have it. */
export const withoutCard = ({ id, card, plannedAt }: Scan, now: number): Scan => ({
  id,
  card,
  plannedAt: plannedAt ?? now,
  isMissing: true,
});

/** Puts a scanned card on a stack. In a deck, it takes the place of a copy without a card. */
function putOnTop(collection: Collection, below: Scan[], card: Card, ownId?: number): Collection {
  const { nextScanId } = collection;
  const filled = collection.isDeck ? findMissingCopy(below, card) : undefined;
  const id = filled?.id ?? ownId ?? nextScanId;
  return {
    ...collection,
    scans: [
      ...below.filter((scan) => scan !== filled),
      { id, card, ...(filled && { fills: filled }) },
    ],
    lastScanned: card,
    nextScanId: Math.max(nextScanId, id + 1),
  };
}

/** The scans below the top one, as they were before it was scanned. */
export function scansBeforeTop(scans: Scan[]): Scan[] {
  const fills = scans.at(-1)?.fills;
  return [...scans.slice(0, -1), ...(fills ? [fills] : [])];
}

/**
 * The card on top, if it is the one that was scanned last. That one may have been removed by hand
 * already, and then nothing that is found out about it may change the card below.
 */
export function findLastScan({ scans, nextScanId }: Collection): Scan | undefined {
  const top = scans.at(-1);
  // Those with another art than the deck asks for were scanned before that was picked.
  if (!top || top.plannedAt !== undefined || top.heldArt !== undefined) return undefined;
  // A card that took the place of a copy in a deck has the id of that.
  return top.fills || top.id === nextScanId - 1 ? top : undefined;
}

/** Replaces the card on top, which was scanned last. */
function changeTop(collection: Collection, card: Card): Collection {
  const { scans } = collection;
  const top = scans.at(-1)!;
  // Now that more is known about the card, it may be for another copy.
  if (top.fills || top.card.number !== card.number) {
    return putOnTop(collection, scansBeforeTop(scans), card, top.fills ? undefined : top.id);
  }
  return {
    ...collection,
    scans: [...scans.slice(0, -1), { ...top, card }],
    lastScanned: card,
  };
}

export function changeCollection(collection: Collection, change: CollectionChange): Collection {
  const { scans, lastScanned, nextScanId } = collection;
  const top = findLastScan(collection);
  switch (change.type) {
    case 'renamed':
      return { ...collection, name: change.name };
    case 'cardsMovedOut':
      // They were here before any card that waits for one, so this deck still comes first.
      return {
        ...collection,
        scans: scans.map((scan) => ({ plannedAt: 0, takenFromId: change.toId, ...scan })),
      };
    case 'deckColorPicked':
      return { ...collection, deckColor: change.color };
    case 'scanningStarted':
      return { ...collection, lastScanned: change.topCard };
    case 'scanned': {
      const { card, plannedAt, takenFromId, heldArt, isMoved } = change;
      const isNewCopy = collection.isDeck && (plannedAt !== undefined || isMoved);
      if (!isNewCopy) return putOnTop(collection, scans, card);
      return {
        ...collection,
        scans: [
          ...scans,
          {
            id: nextScanId,
            card,
            ...(plannedAt !== undefined && { plannedAt }),
            ...(takenFromId && { takenFromId }),
            ...(heldArt !== undefined && { heldArt }),
          },
        ],
        lastScanned: card,
        nextScanId: nextScanId + 1,
      };
    }
    case 'corrected':
      // The wrong card may have been removed by hand already.
      if (top?.card.number !== change.from.number) return collection;
      return changeTop(collection, change.to);
    case 'starsCounted': {
      // The card may have been removed by hand already.
      if (top?.card.number !== change.card.number) return collection;
      const { number, name, stars = 0, art } = top.card;
      if (stars === change.stars) return collection;
      const card = { number, name, ...(change.stars !== 0 && { stars: change.stars }) };
      // An art that was recognized says more than the stars.
      return changeTop(collection, art === undefined ? card : withArt(card, art));
    }
    case 'artRecognized': {
      if (top?.card.number !== change.card.number) return collection;
      if (change.arts.includes(artOf(top.card))) return collection;
      return changeTop(collection, withArt(top.card, change.arts[0]));
    }
    case 'copyAdded':
      return lastScanned
        ? changeCollection(collection, { type: 'scanned', card: lastScanned })
        : collection;
    case 'removed':
      return {
        ...collection,
        scans: scans.flatMap((scan) => {
          if (scan.id !== change.scanId) return [scan];
          return change.isUndone && scan.fills ? [scan.fills] : [];
        }),
      };
    case 'movedOut':
      return {
        ...collection,
        scans: scans.map((scan) =>
          scan.id === change.scanId ? withoutCard(scan, change.now) : scan,
        ),
      };
    case 'primaryPicked':
      return { ...collection, primaryScanId: change.scanId };
    case 'artSwapped': {
      const swap = (card: Card) => withArt(card, change.art);
      const isSwapped = ({ id }: Scan) => change.scanIds.includes(id);
      // Copies that are added from now on are like the one that was scanned last.
      const lastCopy = scans.findLast(isCopyOf(lastScanned));
      return {
        ...collection,
        scans: scans.map((scan) => {
          if (!isSwapped(scan)) return scan;
          const { heldArt, ...rest } = scan;
          return { ...rest, card: swap(scan.card) };
        }),
        lastScanned: lastCopy && isSwapped(lastCopy) ? swap(lastCopy.card) : lastScanned,
      };
    }
  }
}

/**
 * How many copies there are of the last scanned card. Outside of decks, that is only those on
 * top, up to the first other card.
 */
export function countLastScanned({ scans, lastScanned, isDeck }: Collection): number {
  const isCopy = isCopyOf(lastScanned);
  if (isDeck) return scans.filter(isCopy).length;
  return scans.length - 1 - scans.findLastIndex((scan) => !isCopy(scan));
}

/**
 * The copy of the last scanned card that was added last, out of those that are counted. In a deck,
 * copies without a card come after all others.
 */
export function findLastCopy(collection: Collection): Scan | undefined {
  if (countLastScanned(collection) === 0) return undefined;
  const copies = collection.scans.filter(isCopyOf(collection.lastScanned));
  return copies.findLast(({ isMissing }) => !isMissing) ?? copies.at(-1);
}

/** The places of a card in any art in the stack, where 1 was scanned first and lies at the bottom. */
export function findPositions({ scans }: Collection, cardNumber: string): number[] {
  return scans.flatMap(({ card }, index) => (card.number === cardNumber ? [index + 1] : []));
}
