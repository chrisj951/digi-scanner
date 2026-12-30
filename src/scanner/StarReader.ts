/** Equal reads needed to be sure of the number of stars. */
const READS_TO_CONFIRM = 3;

/** Older cards have no stars to read, so trying forever would only take time from the scanning. */
const MAX_READS = 10;

/** Settles on how many stars a scanned card has, from several reads that may differ. */
export class StarReader {
  private scan = '';
  private reads = new Map<number, number>();
  private readCount = 0;
  private isSettled = false;

  /** Records one read for a scan. Returns the number of stars once, when it is certain. */
  update(scan: string, stars: number | null): number | null {
    if (scan !== this.scan) {
      this.scan = scan;
      this.reads.clear();
      this.readCount = 0;
      this.isSettled = false;
    }
    this.readCount += 1;
    if (stars === null || this.isSettled) return null;
    const reads = (this.reads.get(stars) ?? 0) + 1;
    this.reads.set(stars, reads);
    this.isSettled = reads === READS_TO_CONFIRM;
    return this.isSettled ? stars : null;
  }

  /** Whether more reads of this scan are of use. */
  needs(scan: string): boolean {
    return scan !== this.scan || (!this.isSettled && this.readCount < MAX_READS);
  }
}
