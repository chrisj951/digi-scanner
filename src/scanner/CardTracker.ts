import type { Card } from '../cards/types.ts';
import { CopyDetector } from './CopyDetector.ts';
import { distance, findNearest, heightOf, reachOf } from './geometry.ts';
import type { Sighting, TextLine } from './types.ts';

/** Reads of a card in one place needed before it counts as scanned. */
const READS_TO_CONFIRM = 2;
/**
 * How long a different number must be read while the rest of the card's text is
 * unchanged. That is usually the same card with its number misread.
 */
const CONFIRM_CHANGED_NUMBER_MS = 1000;
/** How long a card that was just counted may still be sliding into place. */
const SETTLING_MS = 700;
/** How long a card must be unreadable before it counts as taken away. */
const GONE_AFTER_MS = 350;
/** How long the rest of a card's text can vouch for it without its number. */
const MAX_WITHOUT_NUMBER_MS = 2000;
/** How long a card stays displayed after it was last seen. */
const HIDE_AFTER_MS = 1500;
/** Text further than this from the number belongs to something else. About a card's width. */
const CARD_SIZE_IN_LINE_HEIGHTS = 40;
/** More than this share of the card's other text must still be in place to vouch for it. */
const MIN_LANDMARK_SHARE = 1 / 2;
/** Shorter lines are too common or unreliable to recognize a card by. */
const MIN_LANDMARK_LENGTH = 4;

export type ScanState = {
  /** The card in view, or null. */
  card: Card | null;
  /** How many cards have been scanned, counting identical copies separately. */
  scanCount: number;
};

type TrackedCard = {
  card: Card;
  numberLine: TextLine;
  /** The card's other text, used to recognize it while the number is unreadable. */
  landmarks: TextLine[];
  copies: CopyDetector;
  isPresent: boolean;
  countedAt: number;
  lastSeenAt: number;
  numberSeenAt: number;
};

/**
 * Follows the card in view across noisy reads and counts each new card.
 *
 * An identical copy has the same number, so it only counts as a new card if the
 * previous one left first (its text disappeared, or its number turned up
 * somewhere it could not have moved to), or if the copy was seen arriving.
 */
export class CardTracker {
  private tracked: TrackedCard | null = null;
  private pending: { sighting: Sighting; reads: number; since: number } | null = null;
  private scanCount = 0;

  /** Records one read of the camera image and returns the resulting state. */
  update(lines: TextLine[], sightings: Sighting[], now: number): ScanState {
    if (this.tracked?.isPresent) this.follow(this.tracked, lines, sightings, now);
    this.confirmNewCard(lines, sightings, now);

    const isVisible = this.tracked !== null && now - this.tracked.lastSeenAt <= HIDE_AFTER_MS;
    return { card: isVisible ? this.tracked!.card : null, scanCount: this.scanCount };
  }

  /** Updates the tracked card's position, or marks it as gone. */
  private follow(tracked: TrackedCard, lines: TextLine[], sightings: Sighting[], now: number) {
    const reach = reachOf(tracked.numberLine);
    const isSettling = now - tracked.countedAt < SETTLING_MS;
    const sameNumbers = sightings
      .filter(({ card }) => card.number === tracked.card.number)
      .map(({ line }) => line);

    const numberLine = findNearest(
      sameNumbers,
      tracked.numberLine,
      isSettling ? Infinity : reach,
    );
    let hasCopyLanded = false;
    if (isSettling) tracked.copies.learn(numberLine ?? tracked.numberLine, lines);
    else {
      hasCopyLanded = tracked.copies.update(
        numberLine ?? tracked.numberLine,
        numberLine !== null,
        lines,
        now,
      );
    }

    if (numberLine) {
      tracked.numberLine = numberLine;
      tracked.landmarks = findLandmarks(lines, numberLine);
      tracked.lastSeenAt = now;
      tracked.numberSeenAt = now;
      if (hasCopyLanded) this.count({ card: tracked.card, line: numberLine }, lines, now);
      return;
    }

    if (now - tracked.numberSeenAt <= MAX_WITHOUT_NUMBER_MS) {
      let landmarksSeen = 0;
      const landmarks = tracked.landmarks.map((landmark) => {
        const sameText = lines.filter((line) => line.text === landmark.text);
        const match = findNearest(sameText, landmark, reach);
        if (match) landmarksSeen += 1;
        return match ?? landmark;
      });
      if (landmarksSeen > landmarks.length * MIN_LANDMARK_SHARE) {
        tracked.landmarks = landmarks;
        tracked.lastSeenAt = now;
        return;
      }
    }

    const isElsewhere = sameNumbers.length > 0;
    if (isElsewhere || now - tracked.lastSeenAt >= GONE_AFTER_MS) tracked.isPresent = false;
  }

  /** Counts a card once it has been read in the same place often enough. */
  private confirmNewCard(lines: TextLine[], sightings: Sighting[], now: number) {
    const candidate = sightings.find((sighting) => this.couldBeNew(sighting));
    if (!candidate) {
      this.pending = null;
      return;
    }

    const isSettled =
      this.pending?.sighting.card.number === candidate.card.number &&
      distance(this.pending.sighting.line, candidate.line) <= reachOf(candidate.line);
    const { reads, since } = isSettled ? this.pending! : { reads: 0, since: now };
    this.pending = { sighting: candidate, reads: reads + 1, since };
    if (this.pending.reads < READS_TO_CONFIRM) return;

    const isTextUnchanged = this.tracked?.isPresent && this.tracked.lastSeenAt === now;
    if (isTextUnchanged && now - since < CONFIRM_CHANGED_NUMBER_MS) return;

    this.count(candidate, lines, now);
  }

  private count({ card, line }: Sighting, lines: TextLine[], now: number) {
    this.tracked = {
      card,
      numberLine: line,
      landmarks: findLandmarks(lines, line),
      copies: new CopyDetector(),
      isPresent: true,
      countedAt: now,
      lastSeenAt: now,
      numberSeenAt: now,
    };
    this.pending = null;
    this.scanCount += 1;
  }

  private couldBeNew({ card, line }: Sighting): boolean {
    if (!this.tracked?.isPresent) return true;
    // While a card is present, only a different one in its place can replace it.
    // Anything further away is a neighboring card.
    return (
      card.number !== this.tracked.card.number &&
      distance(line, this.tracked.numberLine) <= reachOf(this.tracked.numberLine)
    );
  }
}

function findLandmarks(lines: TextLine[], numberLine: TextLine): TextLine[] {
  const cardSize = heightOf(numberLine) * CARD_SIZE_IN_LINE_HEIGHTS;
  return lines.filter(
    (line) =>
      line !== numberLine &&
      line.text.length >= MIN_LANDMARK_LENGTH &&
      distance(line, numberLine) <= cardSize,
  );
}
