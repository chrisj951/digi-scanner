import { photoIdOf } from '../cards/cardPhoto.ts';
import type { Card, CardDetails } from '../cards/types.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import {
  findLastScan,
  findMissingCopy,
  scansBeforeTop,
  type Collection,
  type CollectionChange,
  type Scan,
} from './collection.ts';
import {
  findBannedPartners,
  findMaxCopies,
  findSharedLimit,
  type SharedLimit,
} from './copyLimits.ts';
import { sortCards } from './sortCards.ts';

/** Without the Digi-Eggs, which are a small deck of their own. */
export const DECK_SIZE = 50;
export const MAX_DIGI_EGGS = 5;

type FindDetails = (cardNumber: string) => CardDetails | undefined;

/** All copies of one card. The rules count them together, whatever their art. */
type Copies = {
  card: Card;
  count: number;
  isDigiEgg: boolean;
  maxCopies: number;
  sharedLimit: SharedLimit | null;
};

/** All copies of one card that have the same art. */
export type DeckEntry = {
  card: Card;
  count: number;
  /** In the order of the stack. */
  scanIds: number[];
  /** Why the card can't be in the deck like this, or null if it can. */
  problem: string | null;
};

export type Deck = {
  /** One entry per art of each card, sorted. */
  entries: DeckEntry[];
  /** What the rules apply to. */
  copies: Copies[];
  mainCount: number;
  digiEggCount: number;
  /** Cards without details, which count towards the main deck. */
  unknownCount: number;
};

function toCopies(card: Card, count: number, details: CardDetails | undefined): Copies {
  return {
    card,
    count,
    isDigiEgg: details?.type === 'Digi-Egg',
    maxCopies: findMaxCopies(card.number, details),
    sharedLimit: findSharedLimit(card.number, details),
  };
}

/** Counts the cards of a deck, whether or not it follows the rules. */
export function readDeck({ scans }: Pick<Collection, 'scans'>, findDetails: FindDetails): Deck {
  const copiesByNumber = new Map<string, Copies>();
  const scansByArt = new Map<string, Scan[]>();
  const deck = { mainCount: 0, digiEggCount: 0, unknownCount: 0 };
  for (const scan of scans) {
    const { card } = scan;
    const sameArt = scansByArt.get(photoIdOf(card));
    if (sameArt) sameArt.push(scan);
    else scansByArt.set(photoIdOf(card), [scan]);

    const details = findDetails(card.number);
    const copies = copiesByNumber.get(card.number) ?? toCopies(card, 0, details);
    copies.count += 1;
    copiesByNumber.set(card.number, copies);
    if (copies.isDigiEgg) deck.digiEggCount += 1;
    else deck.mainCount += 1;
    if (!details) deck.unknownCount += 1;
  }
  const all = sortCards([...copiesByNumber.values()], findDetails);
  const problems = new Map(all.map((copies) => [copies.card.number, findProblem(copies, all)]));
  const entries = [...scansByArt.values()].map((sameArt) => ({
    card: sameArt[0].card,
    count: sameArt.length,
    scanIds: sameArt.map(({ id }) => id),
    problem: problems.get(sameArt[0].card.number)!,
  }));
  return { ...deck, entries: sortCards(entries, findDetails), copies: all };
}

const formatNames = (all: Copies[]) =>
  all.map(({ card }) => `${toTcgplayerName(card)} (${card.number})`).join(', ');

function findProblem({ card, count, maxCopies }: Copies, all: Copies[]): string | null {
  if (maxCopies === 0) return 'Banned';
  if (count > maxCopies) {
    return `At most ${maxCopies} ${maxCopies === 1 ? 'copy' : 'copies'} allowed`;
  }

  // Only one of the cards that share a limit says so, which may be another one.
  for (const { sharedLimit } of all) {
    if (!sharedLimit?.cardNumbers.includes(card.number)) continue;
    const sharing = all.filter((other) => sharedLimit.cardNumbers.includes(other.card.number));
    if (sharing.reduce((total, other) => total + other.count, 0) > sharedLimit.max) {
      const others = sharing.filter((other) => other.card.number !== card.number);
      return `At most ${sharedLimit.max} copies allowed together with ${formatNames(others)}`;
    }
  }

  const partners = findBannedPartners(card.number);
  const present = all.filter((other) => partners.includes(other.card.number));
  return present.length > 0 ? `Not allowed together with ${formatNames(present)}` : null;
}

export function isValidDeck({ entries, mainCount, digiEggCount }: Deck): boolean {
  return (
    mainCount === DECK_SIZE &&
    digiEggCount <= MAX_DIGI_EGGS &&
    entries.every(({ problem }) => problem === null)
  );
}

/** Why more copies of a card can't be added, or null if they can. */
export function findRefusal(
  deck: Deck,
  card: Card,
  findDetails: FindDetails,
  added = 1,
): string | null {
  const others = deck.copies.filter((other) => other.card.number !== card.number);
  const count = deck.copies.find((other) => other.card.number === card.number)?.count ?? 0;
  const copies = toCopies(card, count + added, findDetails(card.number));
  const problem = findProblem(copies, [...others, copies]);
  if (problem) return problem;
  if (copies.isDigiEgg) {
    return deck.digiEggCount + added > MAX_DIGI_EGGS
      ? `The deck already has ${deck.digiEggCount} Digi-Eggs`
      : null;
  }
  return deck.mainCount + added > DECK_SIZE ? `The deck already has ${deck.mainCount} cards` : null;
}

/** A card that was not added to a deck. */
export type Refusal = { card: Card; reason: string };

/**
 * Turns a change into one that doesn't add more cards than the rules allow. A deck that broke
 * the rules before can still be changed, as long as that doesn't make it worse.
 */
export function applyDeckRules(
  deck: Collection,
  change: CollectionChange,
  /** What happened to the card before this one. */
  lastRefusal: Refusal | null,
  findDetails: FindDetails,
): { change: CollectionChange | null; refusal: Refusal | null } {
  const { scans, lastScanned } = deck;
  const refuseMore = (card: Card, others = scans): Refusal | null => {
    const reason = findRefusal(readDeck({ scans: others }, findDetails), card, findDetails);
    return reason ? { card, reason } : null;
  };
  const refuse = (card: Card, others = scans): Refusal | null => {
    // It takes the place of a copy that is in the deck already.
    if (findMissingCopy(others, card)) return null;
    return refuseMore(card, others);
  };

  if (change.type === 'starsCounted' || change.type === 'artRecognized') {
    // A card that was not added has no place in the deck, and is still refused.
    const isRefused = lastRefusal?.card.number === change.card.number;
    return { change: isRefused ? null : change, refusal: lastRefusal };
  }

  let refusal: Refusal | null = null;
  if (change.type === 'corrected') {
    if (lastRefusal?.card.number === change.from.number) {
      // The misread card was not added, so there is nothing to replace.
      return applyDeckRules(deck, { type: 'scanned', card: change.to }, null, findDetails);
    }
    const top = findLastScan(deck);
    if (top?.card.number === change.from.number) {
      refusal = refuse(change.to, scansBeforeTop(scans));
      // The misread card has to go either way.
      if (refusal) {
        return { change: { type: 'removed', scanId: top.id, isUndone: true }, refusal };
      }
    }
  } else if (change.type === 'scanned') {
    const isNewCopy = change.plannedAt !== undefined || change.isMoved;
    refusal = isNewCopy ? refuseMore(change.card) : refuse(change.card);
  } else if (change.type === 'copyAdded' && lastScanned) {
    refusal = refuse(lastScanned);
  }
  return { change: refusal ? null : change, refusal };
}
