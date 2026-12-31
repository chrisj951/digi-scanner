import type { Card, CardDetails } from '../cards/types.ts';
import type { Collection } from './collection.ts';

/**
 * A deck is likely built around a Digimon with this many copies. Not four, as decks often have only
 * three of their main one, and fewer of others with a higher level.
 */
const MAIN_COPIES = 3;

/**
 * The card whose image stands for a collection: the one that was picked, as long as it is there.
 * Otherwise, that is the first card, or for a deck its Digimon with the highest level out of those
 * with three copies, or out of all if none has that many. If there are several on that level, it is
 * the one with the most copies. Returns null if there are no cards.
 */
export function findPrimaryCard(
  { scans, isDeck, primaryScanId }: Collection,
  findDetails: (cardNumber: string) => CardDetails | undefined,
): Card | null {
  const picked = scans.find(({ id }) => id === primaryScanId);
  if (picked) return picked.card;
  return (isDeck && findTopDigimon(scans, findDetails)) || (scans[0]?.card ?? null);
}

function findTopDigimon(
  scans: Collection['scans'],
  findDetails: (cardNumber: string) => CardDetails | undefined,
): Card | null {
  // Like the rules of decks, this counts copies together whatever their art.
  const digimon = new Map<string, { card: Card; level: number; count: number }>();
  for (const { card } of scans) {
    const known = digimon.get(card.number);
    if (known) {
      known.count += 1;
      continue;
    }
    const details = findDetails(card.number);
    if (details?.type !== 'Digimon' && details?.type !== 'Dual') continue;
    digimon.set(card.number, { card, level: details.level ?? 0, count: 1 });
  }
  // Sorting keeps the order of the stack for those that are equal.
  const [top] = [...digimon.values()].sort(
    (a, b) =>
      Number(b.count >= MAIN_COPIES) - Number(a.count >= MAIN_COPIES) ||
      b.level - a.level ||
      b.count - a.count,
  );
  return top?.card ?? null;
}
