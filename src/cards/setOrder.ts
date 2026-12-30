import { setOf } from './cardNumber.ts';
import releases from './setReleases.json' with { type: 'json' };
import type { Card } from './types.ts';

const ranks = new Map([...releases.running, ...releases.oldestFirst].map((set, i) => [set, i]));

/** Sorts sets by name, so that BT2 comes before BT10. */
export function compareSetNames(a: string, b: string): number {
  const sortKey = (set: string) => set.replace(/\d+/, (digits) => digits.padStart(4, '0'));
  // Plain comparisons, as localeCompare is slow on thousands of cards.
  return Number(sortKey(a) > sortKey(b)) - Number(sortKey(a) < sortKey(b));
}

/** Sorts sets by release, newest first. Sets that aren't listed yet count as the newest. */
function compareSetsNewestFirst(a: string, b: string): number {
  const rankOf = (set: string) => ranks.get(set) ?? ranks.size;
  return rankOf(b) - rankOf(a) || compareSetNames(b, a);
}

/** Sorts cards by set, newest first, and then by number, highest first. */
export function compareNewestFirst(a: Card, b: Card): number {
  return (
    compareSetsNewestFirst(setOf(a.number), setOf(b.number)) ||
    Number(b.number > a.number) - Number(b.number < a.number)
  );
}
