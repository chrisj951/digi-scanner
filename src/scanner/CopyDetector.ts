import { distance, heightOf, reachOf } from './geometry.ts';
import type { TextLine } from './types.ts';

type Offset = { x: number; y: number };

/** Shorter text may well be printed twice on one card. */
const MIN_FULL_MATCH_LENGTH = 8;
const MIN_PARTIAL_MATCH_LENGTH = 6;
/** A copy that stays put this long is lying next to the card, not arriving. */
const NEIGHBOR_AFTER_MS = 1000;
/** Reads without the copy needed before it counts as having landed. */
const READS_TO_LAND = 2;
/** Offsets closer than this are the same, as a multiple of the number's height. */
const TOLERANCE_IN_LINE_HEIGHTS = 3;

/**
 * Notices an identical card being placed on top of the current one. While it
 * arrives, both are partly visible, so the same text shows up in two places.
 */
export class CopyDetector {
  /** Where text is repeated without a new card arriving. */
  private readonly known: Offset[] = [];
  private arriving: { offset: Offset; since: number; readsWithout: number } | null = null;

  /** Treats all repeated text in this read as part of the scene. */
  learn(numberLine: TextLine, lines: TextLine[]) {
    this.known.push(...this.findUnknownOffsets(numberLine, lines));
  }

  /**
   * Records a read and returns whether a copy has just landed on the card.
   * `numberLine` is where the card number is, or was last seen if it is hidden.
   */
  update(numberLine: TextLine, isNumberVisible: boolean, lines: TextLine[], now: number): boolean {
    const offsets = this.findUnknownOffsets(numberLine, lines);
    const { arriving } = this;

    if (offsets.length === 0) {
      // A hidden number means the copy is probably still on its way.
      if (!arriving || !isNumberVisible) return false;
      arriving.readsWithout += 1;
      return arriving.readsWithout >= READS_TO_LAND;
    }

    const tolerance = toleranceOf(numberLine);
    const hasStayed =
      arriving && offsets.some((offset) => distance(offset, arriving.offset) <= tolerance);
    if (!hasStayed) {
      this.arriving = { offset: offsets[0], since: now, readsWithout: 0 };
    } else if (now - arriving.since >= NEIGHBOR_AFTER_MS) {
      this.known.push(...offsets);
      this.arriving = null;
    } else {
      arriving.readsWithout = 0;
    }
    return false;
  }

  /**
   * Finds how far repeated text is apart. One long line repeated at a distance
   * is proof enough. Text that is cut off or close by could be a coincidence,
   * so then two different lines must be repeated the same distance apart.
   */
  private findUnknownOffsets(numberLine: TextLine, lines: TextLine[]): Offset[] {
    const reach = reachOf(numberLine);
    const tolerance = toleranceOf(numberLine);
    const repeats = findRepeats(lines).filter(({ offset }) => lengthOf(offset) > tolerance);

    return repeats
      .filter(
        (repeat) =>
          (repeat.isFullMatch && lengthOf(repeat.offset) > reach) ||
          repeats.some(
            (other) =>
              other.text !== repeat.text && distance(other.offset, repeat.offset) <= tolerance,
          ),
      )
      .map(({ offset }) => offset)
      .filter((offset) => !this.known.some((known) => distance(known, offset) <= tolerance));
  }
}

type Repeat = { text: string; offset: Offset; isFullMatch: boolean };

/** Finds pairs of lines where one has the same text as the other, or its start. */
function findRepeats(lines: TextLine[]): Repeat[] {
  const candidates = lines
    .map((line) => ({ line, text: line.text.toLowerCase().replace(/[^a-z0-9]/g, '') }))
    .filter(({ text }) => text.length >= MIN_PARTIAL_MATCH_LENGTH)
    .sort((a, b) => a.text.length - b.text.length);

  return candidates.flatMap((short, index) =>
    candidates
      .slice(index + 1)
      .filter((long) => long.text.startsWith(short.text))
      .map((long) => ({
        text: short.text,
        offset: offsetBetween(short.line, long.line),
        isFullMatch: short.text === long.text && short.text.length >= MIN_FULL_MATCH_LENGTH,
      })),
  );
}

/** The offset between the starts of two lines, the same whichever comes first. */
function offsetBetween(a: TextLine, b: TextLine): Offset {
  const x = b.x - b.width / 2 - (a.x - a.width / 2);
  const y = b.y - a.y;
  // Small vertical differences are noise, so then the horizontal one decides.
  const isReversed = Math.abs(y) > Math.abs(x) ? y < 0 : x < 0;
  return isReversed ? { x: -x, y: -y } : { x, y };
}

function lengthOf(offset: Offset): number {
  return Math.hypot(offset.x, offset.y);
}

function toleranceOf(numberLine: TextLine): number {
  return heightOf(numberLine) * TOLERANCE_IN_LINE_HEIGHTS;
}
