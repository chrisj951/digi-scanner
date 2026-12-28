export type Card = {
  /** Printed card number, for example "BT1-010". Unique per card. */
  number: string;
  name: string;
};

/** Anywhere a full card list can come from (a web API, a bundled file, ...). */
export interface CardSource {
  fetchCards(): Promise<Card[]>;
}
