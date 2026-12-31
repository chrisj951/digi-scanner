export type Prices = {
  /** The day they are from, such as "2026-12-30". */
  day: string;
  /** The market price of each art in US dollars, by the ID of its image (see `photoIdOf`). */
  usd: Record<string, number>;
};

/**
 * Anywhere prices can come from. A source that names arts differently has to translate them to the
 * IDs of the official card list.
 */
export interface PriceSource {
  /** Tells saved prices of another source apart, so that they are replaced. */
  name: string;
  /** All prices it has. Fails if it can't be reached, or if the format is unknown. */
  fetchPrices(): Promise<Prices>;
}
