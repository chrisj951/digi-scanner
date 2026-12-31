import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import { PlacementDetector } from './PlacementDetector.ts';
import type { Thumbnail } from './types.ts';

/**
 * Some cards have nothing to read, such as older ones without stars, so trying forever would only
 * take time from the scanning.
 */
const MAX_READS = 20;
/** Enough to go back to when a card was placed, once it is scanned. */
const MAX_RECENT_AREAS = 10;
/** How many of those to read at once, as that must not delay the scanning. */
const MAX_READS_AT_ONCE = 4;

type RecentArea = { text: string; area: Uint8Array; at: number };

/** What to look for on a card. */
export type Mark<T> = {
  /** Reads it from a part of the card with this number, or returns null if it can't. */
  read: (area: Uint8Array, cardNumber: string) => T | null;
  /** Equal reads needed to be sure of it. Equal means identical, so objects have to be reused. */
  readsToConfirm: (found: T) => number;
};

/**
 * Finds out something about each scanned card, such as its stars, from several reads that may
 * differ. A card is only scanned after it lay still for a moment, so this keeps the pictures from
 * that time, and usually knows it as soon as the card is scanned. It has a detector of its own, so
 * it can't influence the scanning.
 */
export class AreaReader<T> {
  private readonly catalog: CardCatalog;
  private readonly mark: Mark<T>;
  private readonly detector = new PlacementDetector();
  private recentAreas: RecentArea[] = [];
  /** The last scanned card. */
  private scan = { id: '', number: '', at: 0 };
  private isInView = false;
  private reads = new Map<T, number>();
  private readCount = 0;
  private isSettled = false;

  constructor(catalog: CardCatalog, mark: Mark<T>) {
    this.catalog = catalog;
    this.mark = mark;
  }

  handleThumbnail(thumbnail: Thumbnail, now: number) {
    this.detector.update(thumbnail, now);
  }

  /**
   * Receives the card in view, and how many were scanned. Like `handleArea`, it returns what was
   * found once per scan, when it is certain.
   */
  handleCard(card: Card | null, scanCount: number, now: number): T | null {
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

    // A copy of the previous card can have another art, so only what was seen since it was placed
    // belongs to it. Other cards are told apart by their number, even while they still move.
    const placedAt = this.detector.scene.still?.since ?? Infinity;
    const since = number === previous.number ? placedAt : previous.at;
    const areas = this.recentAreas
      .filter(({ text, at }) => at >= since && this.isScanned(text))
      .slice(-MAX_READS_AT_ONCE);
    for (const { area } of areas) {
      const found = this.read(area);
      if (found !== null) return found;
    }
    return null;
  }

  /** Receives a part of a card, and the text that was read as its number. */
  handleArea(text: string, area: Uint8Array, now: number): T | null {
    this.recentAreas = [...this.recentAreas, { text, area, at: now }].slice(-MAX_RECENT_AREAS);
    const isDone = this.isSettled || this.readCount >= MAX_READS;
    if (!this.isInView || isDone || !this.isScanned(text)) return null;
    return this.read(area);
  }

  private isScanned(text: string): boolean {
    return this.catalog.findInText(text).some(({ number }) => number === this.scan.number);
  }

  private read(area: Uint8Array): T | null {
    this.readCount += 1;
    const found = this.mark.read(area, this.scan.number);
    if (found === null) return null;
    const reads = (this.reads.get(found) ?? 0) + 1;
    this.reads.set(found, reads);
    this.isSettled = reads === this.mark.readsToConfirm(found);
    return this.isSettled ? found : null;
  }
}
