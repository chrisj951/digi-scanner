import { artOf, artPhotoId, photoIdOf } from '../cards/cardPhoto.ts';
import { createCardMatcher } from '../cards/cardSearch.ts';
import type { Card } from '../cards/types.ts';
import {
  changeCollection,
  createCollection,
  ownedCardOf,
  withArt,
  withoutCard,
  type Collection,
  type Scan,
} from './collection.ts';
import { sortResults, type Place, type SearchResult } from './searchCollections.ts';

/** Where the card for one copy in a deck comes from. */
export type CopySource =
  | { from: 'owned' }
  /** Only a copy with another art is left for it. */
  | { from: 'otherArt' }
  /** The deck has no card for it, but these collections do. */
  | { from: 'collection'; collectionNames: string[] }
  /** All owned copies that could be used are in these decks. */
  | { from: 'otherDeck'; deckNames: string[] }
  | { from: 'unowned' };

/** Whether a card lies in the deck for a copy with this source. */
export const isOwned = ({ from }: CopySource) => from === 'owned' || from === 'otherArt';

type Copy = { collection: Collection; scan: Scan };

/** A copy in a deck for which there is an owned card. */
type HeldCopy = Copy & {
  isOtherArt: boolean;
  /** The card in a collection that is used, unless it was scanned into the deck. */
  takenFrom?: Copy;
};

const copiesOf = (collections: Collection[], cardNumber: string): Copy[] =>
  collections.flatMap((collection) =>
    collection.scans
      .filter(({ card }) => card.number === cardNumber)
      .map((scan) => ({ collection, scan })),
  );

const hasSameArt = (a: Copy, b: Copy) => photoIdOf(a.scan.card) === photoIdOf(b.scan.card);
/** Whether an owned copy looks like the one that lies in a deck for a copy there. */
const isLikeHeld = ({ scan: { card, heldArt } }: Copy, owned: Copy) =>
  photoIdOf(owned.scan.card) === artPhotoId(card.number, heldArt ?? artOf(card));
const isTakenFrom = ({ scan }: Copy, { collection }: Copy) => scan.takenFromId === collection.id;

/** Which owned copy to use for one in a deck, from the best to any. */
const PREFERENCES: ((copy: Copy, owned: Copy) => boolean)[] = [
  (copy, owned) => isTakenFrom(copy, owned) && isLikeHeld(copy, owned),
  isTakenFrom,
  isLikeHeld,
  () => true,
];

/**
 * Hands out the owned copies of a card to the decks that use it. Cards that were scanned into a
 * deck lie in it, so they stay there. Those in collections go to the copies that were added to a
 * deck by name, where the first one added comes first, whichever deck that is in. Copies that are
 * known to miss their card stay without one, as somebody has to put it in the deck first.
 */
function handOut(copies: Copy[]) {
  const inDecks = copies.filter(({ collection }) => collection.isDeck);
  const held: HeldCopy[] = inDecks
    .filter(({ scan }) => scan.plannedAt === undefined)
    .map((copy) => ({ ...copy, isOtherArt: copy.scan.heldArt !== undefined }));
  const planned = inDecks
    .filter(({ scan }) => scan.plannedAt !== undefined)
    .sort((a, b) => a.scan.plannedAt! - b.scan.plannedAt!);
  const spare = copies.filter(({ collection }) => !collection.isDeck);

  // First how many each deck gets, so that a later deck can't take a card because of its art.
  const shares = new Map<string, number>();
  const candidates = planned.filter(({ scan }) => !scan.isMissing);
  for (const { collection } of candidates.slice(0, spare.length)) {
    shares.set(collection.id, (shares.get(collection.id) ?? 0) + 1);
  }
  let waiting = candidates;
  for (const fits of PREFERENCES) {
    waiting = waiting.filter((copy) => {
      const share = shares.get(copy.collection.id);
      const index = share ? spare.findIndex((other) => fits(copy, other)) : -1;
      if (index < 0) return true;
      const [takenFrom] = spare.splice(index, 1);
      held.push({ ...copy, isOtherArt: !hasSameArt(copy, takenFrom), takenFrom });
      shares.set(copy.collection.id, share! - 1);
      return false;
    });
  }
  const missing = planned.filter((copy) => copy.scan.isMissing || waiting.includes(copy));
  return { spare, held, missing };
}

/**
 * Writes down which copies in decks have a card, and which one. Do this before every change, so that
 * the change moves no other cards: one that is put in a collection stays there, even if a deck
 * misses it, and a deck keeps the card that lies in it.
 */
export function recordHeld(collections: Collection[]): Collection[] {
  const recorded = new Map<Scan, Scan>();
  const numbers = new Set(
    collections.flatMap(({ isDeck, scans }) =>
      isDeck ? scans.map(({ card }) => card.number) : [],
    ),
  );
  for (const copies of groupByNumber(collections, ({ number }) => numbers.has(number))) {
    const { held, missing } = handOut(copies);
    for (const { scan } of missing) {
      if (!scan.isMissing) recorded.set(scan, withoutCard(scan, scan.plannedAt!));
    }
    for (const { scan, isOtherArt, takenFrom } of held) {
      if (!takenFrom) continue;
      const takenFromId = takenFrom.collection.id;
      const art = isOtherArt ? artOf(takenFrom.scan.card) : undefined;
      if (scan.takenFromId === takenFromId && scan.heldArt === art) continue;
      const { heldArt, ...rest } = scan;
      recorded.set(scan, { ...rest, takenFromId, ...(art !== undefined && { heldArt: art }) });
    }
  }
  if (recorded.size === 0) return collections;
  return collections.map((collection) =>
    collection.scans.some((scan) => recorded.has(scan))
      ? { ...collection, scans: collection.scans.map((scan) => recorded.get(scan) ?? scan) }
      : collection,
  );
}

/**
 * Puts the copies of a card that are in decks at the bottom of their collections, before the art of
 * one changes. Of those that look the same, the lowest one is in the deck. Otherwise, that could
 * become another one, and the cards between them would move.
 */
export function putHeldBelow(collections: Collection[], cardNumber: string): Collection[] {
  const { held } = handOut(copiesOf(collections, cardNumber));
  const taken = new Set(held.map(({ takenFrom }) => takenFrom?.scan));
  return collections.map((collection) => {
    const below = collection.scans.filter((scan) => taken.has(scan));
    return below.length > 0
      ? { ...collection, scans: [...below, ...collection.scans.filter((scan) => !taken.has(scan))] }
      : collection;
  });
}

/**
 * Deletes a collection or deck. Cards from it that are in decks have left it, so they stay there as
 * if they were scanned into the deck.
 */
export function deleteCollection(collections: Collection[], deletedId: string): Collection[] {
  const numbers = new Set(
    collections.find(({ id }) => id === deletedId)!.scans.map(({ card }) => card.number),
  );
  const kept = new Map<Scan, Scan>();
  for (const copies of groupByNumber(collections, ({ number }) => numbers.has(number))) {
    for (const { scan, isOtherArt, takenFrom } of handOut(copies).held) {
      if (takenFrom?.collection.id !== deletedId) continue;
      const { card } = takenFrom.scan;
      kept.set(
        scan,
        isOtherArt ? { id: scan.id, card: scan.card, heldArt: artOf(card) } : { id: scan.id, card },
      );
    }
  }
  return collections
    .filter(({ id }) => id !== deletedId)
    .map((collection) =>
      collection.scans.some((scan) => kept.has(scan))
        ? { ...collection, scans: collection.scans.map((scan) => kept.get(scan) ?? scan) }
        : collection,
    );
}

const namesOf = (copies: Copy[]) => [...new Set(copies.map(({ collection }) => collection.name))];

/** Finds where the card for each copy in a deck comes from, by the id of its scan. */
export function findCopySources(
  collections: Collection[],
  deck: Collection,
): Map<number, CopySource> {
  const sources = new Map<number, CopySource>();
  for (const cardNumber of new Set(deck.scans.map(({ card }) => card.number))) {
    const { spare, held, missing } = handOut(copiesOf(collections, cardNumber));
    for (const { collection, scan, isOtherArt } of held) {
      if (collection.id === deck.id)
        sources.set(scan.id, { from: isOtherArt ? 'otherArt' : 'owned' });
    }
    const elsewhere = held.filter(({ collection }) => collection.id !== deck.id);
    missing
      .filter(({ collection }) => collection.id === deck.id)
      .forEach(({ scan }, index) => {
        if (index < spare.length) {
          sources.set(scan.id, { from: 'collection', collectionNames: namesOf(spare) });
        } else if (index < spare.length + elsewhere.length) {
          sources.set(scan.id, { from: 'otherDeck', deckNames: namesOf(elsewhere) });
        } else sources.set(scan.id, { from: 'unowned' });
      });
  }
  return sources;
}

/** The copies in a deck that are not owned, in its order. Collections have none. */
export function findUnowned(collections: Collection[], deck: Collection): Scan[] {
  if (!deck.isDeck) return [];
  const sources = findCopySources(collections, deck);
  return deck.scans.filter(({ id }) => sources.get(id)!.from === 'unowned');
}

/** How many copies of a card in any art are owned, and how many of them are in other decks. */
export type OwnedCopies = { count: number; inOtherDecks: number; deckNames: string[] };

export function countOwned(
  collections: Collection[],
  cardNumber: string,
  deckId?: string,
): OwnedCopies {
  const { spare, held } = handOut(copiesOf(collections, cardNumber));
  const elsewhere = held.filter(({ collection }) => collection.id !== deckId);
  return {
    count: spare.length + held.length,
    inOtherDecks: elsewhere.length,
    deckNames: namesOf(elsewhere),
  };
}

/** How many copies of each card in any art are owned, by its number. Those without any are left out. */
export function countAllOwned({ stacks, inDecks }: Arrangement): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { isDeck, scans } of inDecks ? [...stacks, inDecks] : stacks) {
    if (isDeck) continue; // They also have copies that are not owned. `inDecks` has the others.
    for (const { card } of scans) counts.set(card.number, (counts.get(card.number) ?? 0) + 1);
  }
  return counts;
}

/** Groups the copies of each card that matches. */
function groupByNumber(collections: Collection[], matches: (card: Card) => boolean): Copy[][] {
  const groups = new Map<string, Copy[]>();
  for (const collection of collections) {
    for (const scan of collection.scans) {
      if (!matches(scan.card)) continue;
      const copies = groups.get(scan.card.number);
      if (copies) copies.push({ collection, scan });
      else groups.set(scan.card.number, [{ collection, scan }]);
    }
  }
  return [...groups.values()];
}

/** The id of the collection of cards in decks, which is not saved. Saved ones never get it. */
export const IN_DECKS_ID = 'in-decks';

export type Arrangement = {
  /** All collections and decks, where collections are without the cards that are in decks. */
  stacks: Collection[];
  /** The owned cards that are in decks, in the order of the decks. Null without any. */
  inDecks: Collection | null;
  /** The name of the deck of each card in `inDecks`, by the id of its scan. */
  deckNames: Map<number, string>;
};

/**
 * Shows each owned card where it is now: cards that are used in a deck have left their collection.
 * That is only worked out, never saved, so a card is back in its old place once no deck uses it.
 */
export function arrangeCards(collections: Collection[]): Arrangement {
  const numbersInDecks = new Set(
    collections.flatMap(({ isDeck, scans }) =>
      isDeck ? scans.map(({ card }) => card.number) : [],
    ),
  );
  const held = groupByNumber(collections, ({ number }) => numbersInDecks.has(number)).flatMap(
    (copies) => handOut(copies).held,
  );
  const left = new Set(held.map(({ takenFrom }) => takenFrom?.scan));
  const heldByScan = new Map(held.map((copy) => [copy.scan, copy]));
  const deckNames = new Map<number, string>();
  const cards: Card[] = [];
  for (const { name, scans } of collections) {
    for (const scan of scans) {
      const copy = heldByScan.get(scan);
      if (!copy) continue;
      // The owned card, which may have another art than the deck asks for.
      cards.push(ownedCardOf((copy.takenFrom ?? copy).scan));
      deckNames.set(cards.length, name);
    }
  }
  return {
    stacks: collections.map((collection) =>
      collection.scans.some((scan) => left.has(scan))
        ? { ...collection, scans: collection.scans.filter((scan) => !left.has(scan)) }
        : collection,
    ),
    inDecks: cards.length > 0 ? createCollection(IN_DECKS_ID, 'Decks', cards) : null,
    deckNames,
  };
}

/** Groups copies by the collection or deck they are in. */
function toPlaces(copies: Copy[]): Place[] {
  const places = new Map<string, Place>();
  for (const { collection, scan } of copies) {
    const place = places.get(collection.id) ?? { collection, scans: [] };
    place.scans.push(scan);
    places.set(collection.id, place);
  }
  return [...places.values()];
}

/**
 * Finds where a card is. Copies that are used in a deck are there, and no longer in the collection
 * they are from. Decks also have the copies that are not owned.
 */
export function findPlaces(collections: Collection[], cardNumber: string): Place[] {
  const copies = copiesOf(collections, cardNumber);
  return toPlaces([...handOut(copies).spare, ...copies.filter((copy) => copy.collection.isDeck)]);
}

/** An owned card in a deck. */
export type OwnedCard = {
  /** The id of the scan in the deck. */
  scanId: number;
  /** With the art that is owned. */
  card: Card;
  /** Where it is from, unless it was scanned into the deck. */
  takenFrom?: { collection: Collection; scan: Scan };
};

/** Finds the owned cards among these of a deck, in its order. */
export function findOwnedIn(
  collections: Collection[],
  deckId: string,
  scanIds: number[],
): OwnedCard[] {
  const removed = collections
    .find(({ id }) => id === deckId)!
    .scans.filter(({ id }) => scanIds.includes(id));
  const numbers = new Set(removed.map(({ card }) => card.number));
  const held = groupByNumber(collections, ({ number }) => numbers.has(number)).flatMap(
    (copies) => handOut(copies).held,
  );
  return removed.flatMap((scan) => {
    const copy = held.find((other) => other.scan === scan);
    if (!copy) return [];
    const { takenFrom } = copy;
    return [{ scanId: scan.id, card: ownedCardOf((takenFrom ?? copy).scan), takenFrom }];
  });
}

/**
 * Whether the saved card on top of a collection is in a deck, so that another one lies on top. It
 * is then not the card that the camera sees.
 */
export function isTopInDeck(collections: Collection[], id: string): boolean {
  const { isDeck, scans } = collections.find((collection) => collection.id === id)!;
  const top = scans.at(-1);
  if (isDeck || !top) return false;
  const { held } = handOut(copiesOf(collections, top.card.number));
  return held.some(({ takenFrom }) => takenFrom?.scan === top);
}

/** Where the cards that leave a deck go. */
export type Destination =
  /** On top of a collection, in the order of the deck. */
  | { type: 'onTop'; collectionId: string }
  /** They are not owned anymore, for example because they were given away. */
  | { type: 'nowhere' };

/** Puts cards of a deck somewhere else, where `changeScans` changes the deck itself. */
function moveOwned(
  collections: Collection[],
  deckId: string,
  owned: OwnedCard[],
  destination: Destination,
  changeScans: (scans: Scan[]) => Scan[],
): Collection[] {
  const moved = new Set(owned.map(({ takenFrom }) => takenFrom?.scan));
  return collections.map((collection) => {
    if (collection.id === deckId) return { ...collection, scans: changeScans(collection.scans) };
    const kept = collection.scans.some((scan) => moved.has(scan))
      ? { ...collection, scans: collection.scans.filter((scan) => !moved.has(scan)) }
      : collection;
    if (destination.type !== 'onTop' || destination.collectionId !== collection.id) return kept;
    return owned.reduce(
      (stack, { card }) => changeCollection(stack, { type: 'scanned', card }),
      kept,
    );
  });
}

/** Removes cards from a deck. Cards that are not owned are only removed there. */
export function takeOutOfDeck(
  collections: Collection[],
  deckId: string,
  scanIds: number[],
  destination: Destination,
): Collection[] {
  const owned = findOwnedIn(collections, deckId, scanIds);
  return moveOwned(collections, deckId, owned, destination, (scans) =>
    scans.filter(({ id }) => !scanIds.includes(id)),
  );
}

/**
 * Moves cards from one collection on top of another, in the order that they have. Those that are in
 * a deck stay there.
 */
export function moveCards(
  collections: Collection[],
  fromId: string,
  scanIds: number[],
  toId: string,
): Collection[] {
  const shown = arrangeCards(collections).stacks.find(({ id }) => id === fromId)!;
  const moved = new Set(shown.scans.filter(({ id }) => scanIds.includes(id)));
  return collections.map((collection) => {
    if (collection.id === fromId) {
      return { ...collection, scans: collection.scans.filter((scan) => !moved.has(scan)) };
    }
    if (collection.id !== toId) return collection;
    return [...moved].reduce(
      (stack, { card }) => changeCollection(stack, { type: 'scanned', card }),
      collection,
    );
  });
}

/** How a card is added to a deck. */
export type PlannedCard = {
  card: Card;
  plannedAt?: number;
  takenFromId?: string;
  heldArt?: number;
  isMoved?: true;
};

/** Finds the other decks that have owned copies of a card. */
export function findInOtherDecks(
  collections: Collection[],
  deckId: string,
  cardNumber: string,
): { deck: Collection; cards: OwnedCard[] }[] {
  return collections
    .filter(({ id, isDeck }) => isDeck && id !== deckId)
    .map((deck) => ({
      deck,
      cards: findOwnedIn(
        collections,
        deck.id,
        deck.scans.filter(({ card }) => card.number === cardNumber).map(({ id }) => id),
      ),
    }))
    .filter(({ cards }) => cards.length > 0);
}

/**
 * How to add an owned card to a deck that is moved there from another one, which has to change by
 * `movedOut` first.
 */
export function planMove(
  card: Card,
  { card: ownedCard, takenFrom }: OwnedCard,
  now: number,
): PlannedCard {
  // It was scanned, so it is the card itself that lies in the deck.
  if (!takenFrom) return { card: ownedCard };
  const heldArt = artOf(ownedCard);
  return {
    card,
    plannedAt: now,
    takenFromId: takenFrom.collection.id,
    // Otherwise, its collection could give another card in the art that the deck asks for.
    ...(heldArt !== artOf(card) && { heldArt }),
  };
}

/** Which of the owned copies to move for a card: one with the same art if there is one. */
export function pickCopyToMove(cards: OwnedCard[], card: Card): OwnedCard {
  return cards.find((owned) => photoIdOf(owned.card) === photoIdOf(card)) ?? cards[0];
}

/** Where a card comes from that is put in a deck for a copy without one. */
export type FillSource =
  | { type: 'collection' | 'deck'; id: string }
  /** It was not owned before, for example because it was bought. */
  | { type: 'new' };

/**
 * Finds a copy without a card among these of one card in a deck, and the collections and decks that
 * have a card for it. Null if all have one.
 */
export function findFills(
  collections: Collection[],
  deck: Collection,
  scanIds: number[],
): { scanId: number; places: Collection[]; decks: Collection[] } | null {
  const sources = findCopySources(collections, deck);
  const scan = deck.scans.findLast(({ id }) => scanIds.includes(id) && !isOwned(sources.get(id)!));
  if (!scan) return null;
  const { number } = scan.card;
  return {
    scanId: scan.id,
    places: findSpares(collections, number).map(({ collection }) => collection),
    decks: findInOtherDecks(collections, deck.id, number).map((other) => other.deck),
  };
}

/** Puts a card in a deck for a copy without one. A deck that it is from misses it from then on. */
export function fillCopy(
  collections: Collection[],
  deckId: string,
  scanId: number,
  source: FillSource,
  now: number,
): Collection[] {
  const fillWith = (planned: PlannedCard, others = collections) =>
    others.map((collection) =>
      collection.id === deckId
        ? {
            ...collection,
            scans: collection.scans.map((scan) =>
              scan.id === scanId ? { id: scanId, ...planned } : scan,
            ),
          }
        : collection,
    );
  const deck = collections.find(({ id }) => id === deckId)!;
  const { card } = deck.scans.find(({ id }) => id === scanId)!;
  if (source.type === 'new') return fillWith({ card });
  if (source.type === 'collection') {
    return fillWith({ card, plannedAt: now, takenFromId: source.id });
  }
  const { cards } = findInOtherDecks(collections, deckId, card.number).find(
    (other) => other.deck.id === source.id,
  )!;
  const moved = pickCopyToMove(cards, card);
  return fillWith(
    planMove(card, moved, now),
    collections.map((collection) =>
      collection.id === source.id
        ? changeCollection(collection, { type: 'movedOut', scanId: moved.scanId, now })
        : collection,
    ),
  );
}

/** The cards that a collection or another deck has for copies without one. */
function findCardsFor(
  collections: Collection[],
  deckId: string,
  cardNumber: string,
  sourceId: string,
): Card[] {
  const place = findSpares(collections, cardNumber).find(
    ({ collection }) => collection.id === sourceId,
  );
  if (place) return place.scans.map(({ card }) => card);
  const other = findInOtherDecks(collections, deckId, cardNumber).find(
    ({ deck }) => deck.id === sourceId,
  );
  return other?.cards.map(({ card }) => card) ?? [];
}

/** A collection or deck, and how many of the cards that a deck misses it has. */
export type Supplier = { collection: Collection; count: number };

/** Finds the collections and other decks that have cards for copies without one, in this order. */
export function findSuppliers(collections: Collection[], deck: Collection): Supplier[] {
  const sources = findCopySources(collections, deck);
  const missing = new Map<string, number>();
  for (const { id, card } of deck.scans) {
    if (isOwned(sources.get(id)!)) continue;
    missing.set(card.number, (missing.get(card.number) ?? 0) + 1);
  }
  const counts = new Map<Collection, number>();
  for (const [cardNumber, needed] of missing) {
    const has = (collection: Collection, available: number) =>
      counts.set(collection, (counts.get(collection) ?? 0) + Math.min(needed, available));
    for (const { collection, scans } of findSpares(collections, cardNumber)) {
      has(collection, scans.length);
    }
    for (const other of findInOtherDecks(collections, deck.id, cardNumber)) {
      has(other.deck, other.cards.length);
    }
  }
  const suppliers = collections.flatMap((collection) => {
    const count = counts.get(collection);
    return count ? [{ collection, count }] : [];
  });
  const isDeck = ({ collection }: Supplier) => Boolean(collection.isDeck);
  return [...suppliers.filter((supplier) => !isDeck(supplier)), ...suppliers.filter(isDeck)];
}

/**
 * Puts all cards in a deck that it misses and that one collection or other deck has. It must be
 * written down which ones it misses (`recordHeld`).
 */
export function fillAll(
  collections: Collection[],
  deckId: string,
  source: { type: 'collection' | 'deck'; id: string },
  now: number,
): Collection[] {
  const { scans } = collections.find(({ id }) => id === deckId)!;
  let filled = collections;
  let missing = scans.filter(({ isMissing }) => isMissing);
  // Copies in the same art first, so that no other copy gets their card.
  for (const isSameArt of [true, false]) {
    missing = missing.filter(({ id, card }) => {
      const cards = findCardsFor(filled, deckId, card.number, source.id);
      const fits = cards.some((other) => !isSameArt || photoIdOf(other) === photoIdOf(card));
      if (fits) filled = fillCopy(filled, deckId, id, source, now);
      return !fits;
    });
  }
  return filled;
}

/** Finds the collections that a card can be taken from, with the copies that are left there. */
export function findSpares(collections: Collection[], cardNumber: string): Place[] {
  return toPlaces(handOut(copiesOf(collections, cardNumber)).spare);
}

/** Finds owned cards by part of their name or number, in collections and the decks they are in. */
export function searchOwned(collections: Collection[], query: string): SearchResult[] {
  const results = groupByNumber(collections, createCardMatcher(query)).map((copies) => {
    const { spare, held } = handOut(copies);
    return { card: copies[0].scan.card, places: toPlaces([...spare, ...held]) };
  });
  return sortResults(results.filter(({ places }) => places.length > 0));
}

/** What happened to the cards in a deck for which another art is picked. */
export type OriginalCards =
  /** They are still there, as the ones in the new art are not. */
  | { type: 'kept' }
  /** They always had the new art, but the app did not know. */
  | { type: 'corrected' }
  | Destination;

/** Another art that is picked for copies in a deck. */
export type ArtExchange = {
  scanIds: number[];
  art: number;
  original: OriginalCards;
  /** Where the new cards are from, if the original ones left. The deck misses any others. */
  sources: FillSource[];
};

/** Finds the owned cards for these copies in a deck that don't have this art. */
export const findInOtherArt = (
  collections: Collection[],
  deckId: string,
  scanIds: number[],
  art: number,
): OwnedCard[] =>
  findOwnedIn(collections, deckId, scanIds).filter(({ card }) => artOf(card) !== art);

/** Picks another art for copies in a deck, and moves the cards as the user says. */
export function exchangeArt(
  collections: Collection[],
  deckId: string,
  { scanIds, art, original, sources }: ArtExchange,
  now: number,
): Collection[] {
  const originals = findInOtherArt(collections, deckId, scanIds, art);
  const originalArts = new Map(originals.map(({ scanId, card }) => [scanId, artOf(card)]));
  const swapIn = (all: Collection[]) =>
    all.map((collection) =>
      collection.id === deckId
        ? changeCollection(collection, { type: 'artSwapped', scanIds, art })
        : collection,
    );

  if (original.type === 'kept') {
    return swapIn(collections).map((collection) =>
      collection.id === deckId
        ? {
            ...collection,
            scans: collection.scans.map((scan) => {
              const heldArt = originalArts.get(scan.id);
              return heldArt === undefined ? scan : { ...scan, heldArt };
            }),
          }
        : collection,
    );
  }

  if (original.type === 'corrected') {
    const corrected = new Set(originals.map(({ takenFrom }) => takenFrom?.scan));
    return swapIn(putHeldBelow(collections, originals[0].card.number)).map((collection) =>
      collection.scans.some((scan) => corrected.has(scan))
        ? {
            ...collection,
            scans: collection.scans.map((scan) =>
              corrected.has(scan) ? { ...scan, card: withArt(scan.card, art) } : scan,
            ),
          }
        : collection,
    );
  }

  const emptied = moveOwned(collections, deckId, originals, original, (scans) =>
    scans.map((scan) => {
      if (!originalArts.has(scan.id)) return scan;
      const { number, name } = scan.card; // The stars were seen on the original card.
      return withoutCard({ ...scan, card: { number, name } }, now);
    }),
  );
  return sources.reduce(
    (filled, source, index) => fillCopy(filled, deckId, originals[index].scanId, source, now),
    swapIn(emptied),
  );
}
