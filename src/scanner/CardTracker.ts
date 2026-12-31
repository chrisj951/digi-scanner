import type { Card } from '../cards/types.ts';
import { distance } from './geometry.ts';
import type { Scene } from './PlacementDetector.ts';
import type { Sighting, TextLine } from './types.ts';

/** Equal reads needed to be sure of a number. */
const READS_TO_CONFIRM = 2;
/** Text recognition lags behind, so reads this soon may still show the previous card. */
const READ_DELAY_MS = 200;
/** For the same reason, reads this soon after the picture moves again still count. */
const READ_GRACE_MS = 250;
/**
 * A number that was not in view before can't be a late read of the previous card. So its card counts
 * as soon as it seems to stop, without waiting until it surely lies still.
 */
const NEW_NUMBER_DELAY_MS = 100;
/** A single read is enough for that if it came this long after the card stopped, and isn't blurred. */
const SHARP_READ_DELAY_MS = 50;
/** Unchanged reads are only repeated now and then, so the last one applies for this long. */
const READ_VALID_MS = 300;
/** How long a new number must be read if no card was seen being placed. */
const CONFIRM_UNPLACED_MS = 1000;
/** How long a card stays displayed after it was last seen. */
const HIDE_AFTER_MS = 1500;

export type ScanState = {
  /** The card in view, or null. */
  card: Card | null;
  /** How many cards have been scanned, counting identical copies separately. */
  scanCount: number;
};

type CurrentCard = {
  card: Card;
  numberLine: TextLine;
  /** All card numbers in view when this card was counted, including neighbors. */
  knownNumbers: Set<string>;
  /** Reads of this number while the card lay still. */
  reads: number;
  lastSeenAt: number;
};

/**
 * Counts each card once it lies still. A card that was placed always counts,
 * even if it is identical to the previous one. It counts from the first read, as
 * the next card may follow quickly; if that was a misread, it is corrected. A card
 * with another number than before counts a little earlier, while it settles.
 */
export class CardTracker {
  private current: CurrentCard | null = null;
  private pending: { number: string; reads: number; since: number } | null = null;
  private lastRead: { sightings: Sighting[]; at: number } | null = null;
  /** The number in view that is not known yet, and how often it was read in a row. */
  private newNumber: { number: string; reads: number } | null = null;
  private countedPlacements = 0;
  private scanCount = 0;

  /** Records one read of the camera image and returns the resulting state. */
  update(sightings: Sighting[], scene: Scene, now: number): ScanState {
    this.rememberRead(sightings, now);
    const isStill = isStillAt(scene, now);
    if (!this.countPlacedCard(sightings, scene, now)) {
      if (!isStill) this.pending = null;
      else if (scene.placements <= this.countedPlacements) this.checkForOtherCard(sightings, now);
    }

    const { current } = this;
    if (current && sightings.some(({ card }) => card.number === current.card.number)) {
      current.lastSeenAt = now;
      if (isStill) current.reads += 1;
    }
    return this.stateAt(now);
  }

  /** Counts a card that was placed as soon as the picture shows it, without waiting for a read. */
  updateScene(scene: Scene, now: number): ScanState {
    const { lastRead } = this;
    if (lastRead && now - lastRead.at <= READ_VALID_MS) {
      this.countPlacedCard(lastRead.sightings, scene, now);
    }
    return this.stateAt(now);
  }

  private stateAt(now: number): ScanState {
    const { current } = this;
    const isVisible = current !== null && now - current.lastSeenAt <= HIDE_AFTER_MS;
    return { card: isVisible ? current.card : null, scanCount: this.scanCount };
  }

  private rememberRead(sightings: Sighting[], now: number) {
    this.lastRead = { sightings, at: now };
    const number = this.findUnknown(sightings)?.card.number;
    if (!number) this.newNumber = null;
    else if (this.newNumber?.number === number) this.newNumber.reads += 1;
    else this.newNumber = { number, reads: 1 };
  }

  /** Counts the card that was placed, if there is one, and returns whether it did. */
  private countPlacedCard(sightings: Sighting[], scene: Scene, now: number): boolean {
    if (sightings.length === 0) return false;
    const isPlaced = isStillAt(scene, now) && scene.placements > this.countedPlacements;
    const isSettling = !isPlaced && this.isNewCardSettling(scene, now);
    if (!isPlaced && !isSettling) return false;

    const { current } = this;
    // Without a new number, the placed card is a copy of the one it covers.
    const placed =
      this.findUnknown(sightings) ??
      [...sightings].sort(
        (a, b) => distance(a.line, current!.numberLine) - distance(b.line, current!.numberLine),
      )[0];
    this.setCurrent(placed, sightings, now);
    // A card that is settling becomes a placement later, which must not count again.
    this.countedPlacements = scene.placements + (isSettling ? 1 : 0);
    this.scanCount += 1;
    return true;
  }

  private isNewCardSettling({ arriving, placements }: Scene, now: number): boolean {
    const { newNumber, lastRead } = this;
    const quietSince = arriving?.quietSince ?? null;
    if (quietSince === null || !newNumber || placements < this.countedPlacements) return false;
    const isCertain =
      newNumber.reads >= READS_TO_CONFIRM || lastRead!.at - quietSince >= SHARP_READ_DELAY_MS;
    return isCertain && now - quietSince >= NEW_NUMBER_DELAY_MS;
  }

  /** Handles a new number although nothing was placed since the last count. */
  private checkForOtherCard(sightings: Sighting[], now: number) {
    const candidate = this.findUnknown(sightings);
    if (!candidate) {
      this.pending = null;
      return;
    }
    const { number } = candidate.card;
    const { reads, since } =
      this.pending?.number === number ? this.pending : { reads: 0, since: now };
    this.pending = { number, reads: reads + 1, since };
    if (this.pending.reads < READS_TO_CONFIRM) return;

    const wasMisread = this.current !== null && this.current.reads < READS_TO_CONFIRM;
    if (!wasMisread && now - since < CONFIRM_UNPLACED_MS) return;
    this.setCurrent(candidate, sightings, now);
    if (!wasMisread) this.scanCount += 1;
  }

  private setCurrent({ card, line }: Sighting, sightings: Sighting[], now: number) {
    this.current = {
      card,
      numberLine: line,
      knownNumbers: new Set(sightings.map((sighting) => sighting.card.number)),
      reads: 0,
      lastSeenAt: now,
    };
    this.pending = null;
    this.newNumber = null;
  }

  private findUnknown(sightings: Sighting[]): Sighting | undefined {
    return sightings.find(({ card }) => !this.current?.knownNumbers.has(card.number));
  }
}

/** Whether the picture is still, and reads show what is in it now. */
function isStillAt({ still }: Scene, now: number): boolean {
  return still !== null && now - still.since >= READ_DELAY_MS && now - still.until <= READ_GRACE_MS;
}
