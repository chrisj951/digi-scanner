/** As many as the images of a deck have next to each other on a phone. */
const MIN_COLUMNS = 3;
/**
 * How tall the cards together may get, as a multiple of the width. Android leaves out everything
 * with rounded corners below 16384 pixels, which is 17 times the width. So more cards than fit are
 * made smaller, with more next to each other.
 */
const MAX_HEIGHT = 16;
/** Height of a card with its count, as a multiple of its width. */
const TILE_HEIGHT = 1.6;

/** Divides cards over the rows of one long image. */
export function toImageRows<T>(entries: T[]): { rows: T[][]; columns: number } {
  const columns = Math.max(
    MIN_COLUMNS,
    Math.ceil(Math.sqrt((entries.length * TILE_HEIGHT) / MAX_HEIGHT)),
  );
  const rows = Array.from({ length: Math.ceil(entries.length / columns) }, (_, i) =>
    entries.slice(i * columns, (i + 1) * columns),
  );
  return { rows, columns };
}
