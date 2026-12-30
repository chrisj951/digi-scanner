import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card, Stars } from '../cards/types.ts';
import { countStars } from './countStars.ts';
import { PlacementDetector } from './PlacementDetector.ts';
import type { StarArea } from './readStarArea.ts';
import type { Thumbnail } from './types.ts';

/** Equal reads needed to be sure of a number of stars. */
const READS_TO_CONFIRM = 2;
/**
 * More are needed to be sure that there are none, as a finger may still cover them. Waiting for
 * that isn't noticeable, because a card is shown without stars until then anyway.
 */
const READS_TO_CONFIRM_NONE = 5;
/** Older cards have no stars to read, so trying forever would only take time from the scanning. */
const MAX_READS = 20;
/** Enough to go back to when a card was placed, once it is scanned. */
const MAX_RECENT_AREAS = 10;
/** How many of those to read at once, as that must not delay the scanning. */
const MAX_READS_AT_ONCE = 4;

type RecentArea = { text: string; area: StarArea; at: number };

/**
 * Finds out how many stars each scanned card has, or if it has "SP", from several reads that may differ. A card is
 * only scanned after it lay still for a moment, so this keeps the pictures from that time, and
 * usually knows the stars as soon as the card is scanned. It has a detector of its own, so it can't
 * influence the scanning.
 */
export class StarReader {
  private readonly catalog: CardCatalog;
  private readonly detector = new PlacementDetector();
  private recentAreas: RecentArea[] = [];
  /** The last scanned card. */
  private scan = { id: '', number: '', at: 0 };
  private isInView = false;
  private reads = new Map<Stars, number>();
  private readCount = 0;
  private isSettled = false;

  constructor(catalog: CardCatalog) {
    this.catalog = catalog;
  }

  handleThumbnail(thumbnail: Thumbnail, now: number) {
    this.detector.update(thumbnail, now);
  }

  /**
   * Receives the card in view, and how many were scanned. Like `handleArea`, it returns the number
   * of stars once per scan, when it is certain.
   */
  handleCard(card: Card | null, scanCount: number, now: number): Stars | null {
    this.isInView = card !== null;
    if (!card) return null;
    const { number } = card;
    // A misread card is corrected without counting it again.
    const id = `${scanCount} ${number}`;
    const previous = this.scan;
    // A card that is back in view was not scanned again.
    if (id === previous.id) return null;
    this.scan = { id, number, at: now };
    this.reads.clear();
    this.readCount = 0;
    this.isSettled = false;

    // A copy of the previous card can have other stars, so only what was seen since it was placed
    // belongs to it. Other cards are told apart by their number, even while they still move.
    const placedAt = this.detector.scene.still?.since ?? Infinity;
    const since = number === previous.number ? placedAt : previous.at;
    const areas = this.recentAreas
      .filter(({ text, at }) => at >= since && this.isScanned(text))
      .slice(-MAX_READS_AT_ONCE);
    for (const { area } of areas) {
      const stars = this.read(area);
      if (stars !== null) return stars;
    }
    return null;
  }

  /** Receives the area with the stars of a card, and the text that was read as its number. */
  handleArea(text: string, area: StarArea, now: number): Stars | null {
    this.recentAreas = [...this.recentAreas, { text, area, at: now }].slice(-MAX_RECENT_AREAS);
    const isDone = this.isSettled || this.readCount >= MAX_READS;
    if (!this.isInView || isDone || !this.isScanned(text)) return null;
    return this.read(area);
  }

  private isScanned(text: string): boolean {
    return this.catalog.findInText(text).some(({ number }) => number === this.scan.number);
  }

  private read(area: StarArea): Stars | null {
    this.readCount += 1;
    const stars = countStars(area);
    if (stars === null) return null;
    const reads = (this.reads.get(stars) ?? 0) + 1;
    this.reads.set(stars, reads);
    this.isSettled = reads === (stars === 0 ? READS_TO_CONFIRM_NONE : READS_TO_CONFIRM);
    return this.isSettled ? stars : null;
  }
}
