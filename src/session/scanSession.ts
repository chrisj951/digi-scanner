import type { Card } from '../cards/types.ts';

/** One physical card in the stack. */
export type Scan = { id: number; card: Card };

export type ScanSession = {
  /** Every scan in order, so a scan's position is its place in the stack. */
  scans: Scan[];
  /** The card scanned last. It stays selected even if its scans are removed. */
  lastScanned: Card | null;
  nextId: number;
};

/**
 * Cards are only ever added on top, as anywhere else would no longer match the
 * physical stack.
 */
export type ScanSessionAction =
  | { type: 'scanned'; card: Card }
  /** The last scan turned out to be a different card. */
  | { type: 'corrected'; from: Card; to: Card }
  /** Adds another copy of the last scanned card. */
  | { type: 'copyAdded' }
  /** Removes a copy of the last scanned card, but only from the top of the stack. */
  | { type: 'copyRemoved' }
  | { type: 'removed'; id: number }
  | { type: 'cleared' };

export const EMPTY_SESSION: ScanSession = { scans: [], lastScanned: null, nextId: 1 };

export function scanSessionReducer(session: ScanSession, action: ScanSessionAction): ScanSession {
  const { scans, lastScanned, nextId } = session;
  const top = scans.at(-1);
  switch (action.type) {
    case 'scanned':
      return {
        scans: [...scans, { id: nextId, card: action.card }],
        lastScanned: action.card,
        nextId: nextId + 1,
      };
    case 'corrected':
      // The wrong card may have been removed by hand already.
      if (top?.card.number !== action.from.number) return session;
      return {
        ...session,
        scans: [...scans.slice(0, -1), { ...top, card: action.to }],
        lastScanned: action.to,
      };
    case 'copyAdded':
      return lastScanned
        ? scanSessionReducer(session, { type: 'scanned', card: lastScanned })
        : session;
    case 'copyRemoved':
      return countTopCopies(session) > 0 ? { ...session, scans: scans.slice(0, -1) } : session;
    case 'removed':
      return { ...session, scans: scans.filter(({ id }) => id !== action.id) };
    case 'cleared':
      return EMPTY_SESSION;
  }
}

/** How many copies of the last scanned card lie on top, up to the first other card. */
export function countTopCopies({ scans, lastScanned }: ScanSession): number {
  const lastOther = scans.map(({ card }) => card.number !== lastScanned?.number).lastIndexOf(true);
  return scans.length - 1 - lastOther;
}
