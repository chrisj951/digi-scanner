import { photoIdOf } from '../cards/cardPhoto.ts';
import type { Card, CardDetails } from '../cards/types.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Collection, Scan } from './collection.ts';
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
  return { ...deck, entries: sortCards(entries, findDetails) };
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

/** Whether a deck has too many cards, or some that are not allowed. Too few is not finished yet. */
export function breaksRules({ entries, mainCount, digiEggCount }: Deck): boolean {
  return (
    mainCount > DECK_SIZE ||
    digiEggCount > MAX_DIGI_EGGS ||
    entries.some(({ problem }) => problem !== null)
  );
}

export function isValidDeck(deck: Deck): boolean {
  return deck.mainCount === DECK_SIZE && !breaksRules(deck);
}

/** Which rule a card breaks in a deck, or would with more copies of it. Null if it breaks none. */
export function findBrokenRule(
  { scans }: Pick<Collection, 'scans'>,
  card: Card,
  findDetails: FindDetails,
  added = 0,
): string | null {
  const more = Array.from({ length: added }, () => ({ id: 0, card }));
  const deck = readDeck({ scans: [...scans, ...more] }, findDetails);
  const entry = deck.entries.find((other) => other.card.number === card.number);
  if (!entry) return null; // All copies were removed.
  if (entry.problem) return entry.problem;
  if (findDetails(card.number)?.type === 'Digi-Egg') {
    const { digiEggCount } = deck;
    return digiEggCount > MAX_DIGI_EGGS
      ? `${digiEggCount} Digi-Eggs of at most ${MAX_DIGI_EGGS}`
      : null;
  }
  return deck.mainCount > DECK_SIZE ? `${deck.mainCount} of ${DECK_SIZE} cards` : null;
}
