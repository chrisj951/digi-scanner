import { photoIdOf } from '../cards/cardPhoto.ts';
import { createCardMatcher } from '../cards/cardSearch.ts';
import type { Card } from '../cards/types.ts';
import {
  changeCollection,
  createCollection,
  findFirstPlanned,
  type Collection,
  type Scan,
} from './collection.ts';
import { sortResults, type Place, type SearchResult } from './searchCollections.ts';

/** Where the card for one copy in a deck comes from. */
export type CopySource =
  | { from: 'owned' }
  /** Only a copy with another art is left for it. */
  | { from: 'otherArt' }
  /** All owned copies that could be used are in these decks. */
  | { from: 'otherDeck'; deckNames: string[] }
  | { from: 'unowned' };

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
const isTakenFrom = ({ scan }: Copy, { collection }: Copy) => scan.takenFromId === collection.id;

/** Which owned copy to use for one in a deck, from the best to any. */
const PREFERENCES: ((copy: Copy, owned: Copy) => boolean)[] = [
  (copy, owned) => isTakenFrom(copy, owned) && hasSameArt(copy, owned),
  isTakenFrom,
  hasSameArt,
  () => true,
];

/**
 * Hands out the owned copies of a card to the decks that use it. Cards that were scanned into a
 * deck lie in it, so they stay there. Those in collections go to the copies that were added to a
 * deck by name, where the first one added comes first, whichever deck that is in.
 */
function handOut(copies: Copy[]) {
  const inDecks = copies.filter(({ collection }) => collection.isDeck);
  const held: HeldCopy[] = inDecks
    .filter(({ scan }) => scan.plannedAt === undefined)
    .map((copy) => ({ ...copy, isOtherArt: false }));
  const planned = inDecks
    .filter(({ scan }) => scan.plannedAt !== undefined)
    .sort((a, b) => a.scan.plannedAt! - b.scan.plannedAt!);
  const spare = copies.filter(({ collection }) => !collection.isDeck);

  // First how many each deck gets, so that a later deck can't take a card because of its art.
  const shares = new Map<string, number>();
  for (const { collection } of planned.slice(0, spare.length)) {
    shares.set(collection.id, (shares.get(collection.id) ?? 0) + 1);
  }
  let missing: Copy[] = planned;
  for (const fits of PREFERENCES) {
    missing = missing.filter((copy) => {
      const share = shares.get(copy.collection.id);
      const index = share ? spare.findIndex((other) => fits(copy, other)) : -1;
      if (index < 0) return true;
      const [takenFrom] = spare.splice(index, 1);
      held.push({ ...copy, isOtherArt: !hasSameArt(copy, takenFrom), takenFrom });
      shares.set(copy.collection.id, share! - 1);
      return false;
    });
  }
  return { spare, held, missing };
}

const namesOf = (copies: Copy[]) => [...new Set(copies.map(({ collection }) => collection.name))];

/** Finds where the card for each copy in a deck comes from, by the id of its scan. */
export function findCopySources(
  collections: Collection[],
  deck: Collection,
): Map<number, CopySource> {
  const sources = new Map<number, CopySource>();
  for (const cardNumber of new Set(deck.scans.map(({ card }) => card.number))) {
    const { held, missing } = handOut(copiesOf(collections, cardNumber));
    for (const { collection, scan, isOtherArt } of held) {
      if (collection.id === deck.id)
        sources.set(scan.id, { from: isOtherArt ? 'otherArt' : 'owned' });
    }
    const elsewhere = held.filter(({ collection }) => collection.id !== deck.id);
    missing
      .filter(({ collection }) => collection.id === deck.id)
      .forEach(({ scan }, index) =>
        sources.set(
          scan.id,
          index < elsewhere.length
            ? { from: 'otherDeck', deckNames: namesOf(elsewhere) }
            : { from: 'unowned' },
        ),
      );
  }
  return sources;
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
      cards.push((copy.takenFrom ?? copy).scan.card);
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
    const { card } = (takenFrom ?? copy).scan;
    return [{ scanId: scan.id, card, takenFrom }];
  });
}

/** Where the cards that leave a deck go. */
export type Destination =
  /** On top of a collection, in the order of the deck. */
  | { type: 'onTop'; collectionId: string }
  /** They are not owned anymore, for example because they were given away. */
  | { type: 'nowhere' };

/** Removes cards from a deck. Cards that are not owned are only removed there. */
export function takeOutOfDeck(
  collections: Collection[],
  deckId: string,
  scanIds: number[],
  destination: Destination,
): Collection[] {
  const owned = findOwnedIn(collections, deckId, scanIds);
  const moved = new Set(owned.map(({ takenFrom }) => takenFrom?.scan));
  return collections.map((collection) => {
    if (collection.id === deckId) {
      return {
        ...collection,
        scans: collection.scans.filter(({ id }) => !scanIds.includes(id)),
      };
    }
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

/** How a card is added to a deck. */
export type PlannedCard = { card: Card; plannedAt?: number; takenFromId?: string };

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
 * `movedOut`. It must not go to another copy that waits for one, so it is added before those.
 */
export function planMove(
  card: Card,
  fromDeck: Collection,
  { card: ownedCard, takenFrom }: OwnedCard,
): PlannedCard {
  // It was scanned, so it is the card itself that lies in the deck.
  if (!takenFrom) return { card: ownedCard };
  const { plannedAt } = findFirstPlanned(fromDeck, card.number)!;
  return { card, plannedAt: plannedAt! - 1, takenFromId: takenFrom.collection.id };
}

/**
 * Finds the copy among these of one card in a deck that waits for a card in another deck, and the
 * decks that it can be moved from. Null if none does.
 */
export function findMoves(
  collections: Collection[],
  deck: Collection,
  scanIds: number[],
): { scanId: number; decks: Collection[] } | null {
  const sources = findCopySources(collections, deck);
  const scan = deck.scans.findLast(
    ({ id }) => scanIds.includes(id) && sources.get(id)!.from === 'otherDeck',
  );
  if (!scan) return null;
  const others = findInOtherDecks(collections, deck.id, scan.card.number);
  return { scanId: scan.id, decks: others.map((other) => other.deck) };
}

/** Which of the owned copies to move for a card: one with the same art if there is one. */
export function pickCopyToMove(cards: OwnedCard[], card: Card): OwnedCard {
  return cards.find((owned) => photoIdOf(owned.card) === photoIdOf(card)) ?? cards[0];
}

/**
 * Moves an owned card from another deck to a copy in this one that waits for it. Both copies
 * keep their places, and the one in the other deck waits for a card from then on.
 */
export function moveToDeck(
  collections: Collection[],
  deckId: string,
  scanId: number,
  fromDeckId: string,
  now: number,
): Collection[] {
  const { card } = collections
    .find(({ id }) => id === deckId)!
    .scans.find(({ id }) => id === scanId)!;
  const source = findInOtherDecks(collections, deckId, card.number).find(
    ({ deck }) => deck.id === fromDeckId,
  )!;
  const moved = pickCopyToMove(source.cards, card);
  const planned = planMove(card, source.deck, moved);
  return collections.map((collection) => {
    if (collection.id === deckId) {
      return {
        ...collection,
        scans: collection.scans.map((scan) =>
          scan.id === scanId ? { id: scanId, ...planned } : scan,
        ),
      };
    }
    return collection.id === fromDeckId
      ? changeCollection(collection, { type: 'movedOut', scanId: moved.scanId, now })
      : collection;
  });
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
