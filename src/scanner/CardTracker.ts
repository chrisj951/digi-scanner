import type { Card } from '../cards/types.ts';

/** Matching reads in a row needed before a card is reported. */
const READS_TO_CONFIRM = 2;
/** How long a card stays reported after it was last read. */
const LOST_AFTER_MS = 1500;

/** Turns noisy per-frame matches into one steady "current card". */
export class CardTracker {
  private current: Card | null = null;
  private lastSeenAt = 0;
  private pending: Card | null = null;
  private pendingReads = 0;

  /** Records the cards matched in one read and returns the current card. */
  update(matches: Card[], now: number): Card | null {
    if (this.current && matches.some((card) => card.number === this.current?.number)) {
      this.lastSeenAt = now;
      this.pending = null;
      return this.current;
    }

    const candidate = matches[0] ?? null;
    this.pendingReads =
      candidate && candidate.number === this.pending?.number ? this.pendingReads + 1 : 1;
    this.pending = candidate;

    if (candidate && this.pendingReads >= READS_TO_CONFIRM) {
      this.current = candidate;
      this.lastSeenAt = now;
      this.pending = null;
    } else if (this.current && now - this.lastSeenAt > LOST_AFTER_MS) {
      this.current = null;
    }
    return this.current;
  }
}
