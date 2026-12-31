export type Prices = {
  /** The day they are from, such as "2026-12-30". */
  day: string;
  /**
   * The market price of each art in US dollars, by the ID of its image (see `photoIdOf`). Null if
   * the art is sold, but has no market price.
   */
  usd: Record<string, number | null>;
  /**
   * What an art costs that is not in `usd`, by card number. Missing for cards where nobody can
   * tell, and in prices that were saved by older app versions.
   */
  assumed?: Record<string, number>;
};

/**
 * Anywhere prices can come from. A source that names arts differently has to translate them to the
 * IDs of the official card list.
 */
export interface PriceSource {
  /** Tells saved prices of another source apart, so that they are replaced. */
  name: string;
  /**
   * All prices it has. Fails if it can't be reached, if some are missing, or if the format is
   * unknown.
   */
  fetchPrices(): Promise<Prices>;
}
