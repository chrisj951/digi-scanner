import type { Thumbnail } from './types.ts';

/** Compare pictures about this far apart, so the frame rate doesn't matter. */
const MIN_INTERVAL_MS = 80;
/** Brightness difference (of 255) that is more than camera noise. */
const MIN_CELL_CHANGE = 15;
/**
 * Share of the picture that changes between pictures when something moves. Less
 * than that is a hand leaving or a card settling, while the card is readable.
 */
const MOVING_SHARE = 0.1;
/** How much must change in total, over one movement, to place a card. */
const PLACEMENT_SHARE = 0.4;
/** How long the picture must stay the same before a movement is over. */
const STILL_AFTER_MS = 150;

export type Scene = {
  /** The last time the picture was still, or null if it never was. */
  still: { since: number; until: number } | null;
  /** How many times something large moved into place. */
  placements: number;
  /**
   * Something large that moved into view and may still be moving. It becomes a placement once the
   * picture is still. Until then, `quietSince` is when it last seemed to stop, or null if it moves.
   */
  arriving: { quietSince: number | null } | null;
};

/**
 * Notices cards being placed by watching how much of the picture changes. This
 * works for identical cards too, which look the same before and after. It
 * expects the phone to be held still, for example by a stand.
 */
export class PlacementDetector {
  private last: { thumbnail: Thumbnail; at: number } | null = null;
  private still: Scene['still'] = null;
  private quietSince: number | null = null;
  private moved = 0;
  private placements = 0;

  update(thumbnail: Thumbnail, now: number) {
    if (this.last && now - this.last.at < MIN_INTERVAL_MS) return;
    const change = this.last ? changedShare(this.last.thumbnail, thumbnail) : 0;
    this.last = { thumbnail, at: now };

    if (change >= MOVING_SHARE) {
      this.moved += change;
      this.quietSince = null;
      return;
    }
    this.quietSince ??= now;
    if (now - this.quietSince < STILL_AFTER_MS) return;
    this.still = { since: this.quietSince, until: now };
    if (this.moved >= PLACEMENT_SHARE) this.placements += 1;
    this.moved = 0;
  }

  get scene(): Scene {
    const { still, placements, moved, quietSince } = this;
    return { still, placements, arriving: moved >= PLACEMENT_SHARE ? { quietSince } : null };
  }
}

/** The share of cells that changed, apart from the whole picture getting lighter or darker. */
function changedShare(before: Thumbnail, after: Thumbnail): number {
  const changes = after.map((value, index) => value - before[index]);
  const overall = [...changes].sort((a, b) => a - b)[changes.length >> 1];
  return changes.filter((c) => Math.abs(c - overall) > MIN_CELL_CHANGE).length / changes.length;
}
