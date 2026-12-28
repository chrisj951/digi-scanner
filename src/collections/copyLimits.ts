import type { CardDetails } from '../cards/types.ts';
import restrictions from './restrictions.json';

const DEFAULT_MAX_COPIES = 4;

/** The date from which the known bans and restrictions apply. */
export const RESTRICTIONS_DATE = restrictions.effective;

/** Cards that may only have so many copies in total. */
export type SharedLimit = { max: number; cardNumbers: string[] };

const officialLimits = new Map(
  Object.entries(restrictions.limits).flatMap(([max, cards]) =>
    Object.keys(cards).map((cardNumber) => [cardNumber, Number(max)] as const),
  ),
);

const bannedPairs = restrictions.bannedPairs.map(({ a, b }) => [Object.keys(a), Object.keys(b)]);

const readText = (details: CardDetails | undefined) =>
  Object.values(details?.effects ?? {}).join('\n');

/** How many copies a deck may have: the official limit, or else what the card itself says. */
export function findMaxCopies(cardNumber: string, details: CardDetails | undefined): number {
  const printed = /include up to (\d+) copies of cards with this card.s card number/i.exec(
    readText(details),
  );
  return officialLimits.get(cardNumber) ?? (printed ? Number(printed[1]) : DEFAULT_MAX_COPIES);
}

/** The limit that a card says it shares with others, such as a reprint with the original. */
export function findSharedLimit(
  cardNumber: string,
  details: CardDetails | undefined,
): SharedLimit | null {
  const printed = /more than (\d+) total copies of this and (.+)/i.exec(readText(details));
  if (!printed) return null;
  const others = [...printed[2].matchAll(/\[([A-Z0-9]+-\d+)\]/g)].map(([, number]) => number);
  return { max: Number(printed[1]), cardNumbers: [cardNumber, ...others] };
}

/** The cards that can't be in the same deck as this one. */
export function findBannedPartners(cardNumber: string): string[] {
  return bannedPairs.flatMap(([a, b]) => {
    if (a.includes(cardNumber)) return b;
    return b.includes(cardNumber) ? a : [];
  });
}
