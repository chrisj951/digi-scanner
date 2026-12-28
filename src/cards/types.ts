export type Card = {
  /** Printed card number, for example "BT1-010". Unique per card. */
  number: string;
  name: string;
};

/** "Dual" cards are both a Digimon and an Option. */
export type CardType = 'Digimon' | 'Digi-Egg' | 'Tamer' | 'Option' | 'Dual';

export type CardColor = 'Red' | 'Blue' | 'Yellow' | 'Green' | 'Black' | 'Purple' | 'White';

export type EffectKind =
  | 'main'
  /** Works while the card lies under another one. */
  | 'inherited'
  | 'security'
  /** The Option half of a dual card. */
  | 'option'
  /** Works while the card is linked to a Digimon. */
  | 'link'
  /** The memory that an ACE card costs when it leaves the field. */
  | 'overflow'
  /** Special ways to play the card, such as DigiXros, DNA Digivolve and Link. */
  | 'requirements';

/** What is printed on a card. Values that a card doesn't have are left out. */
export type CardDetails = {
  type: CardType;
  /** One or two colors, main color first. */
  colors: CardColor[];
  /** Some Digimon and Digi-Eggs have no level. */
  level?: number;
  dp?: number;
  /** The use cost for options and dual cards. */
  playCost?: number;
  /** Only the first cost, as some cards have several. */
  digivolveCost?: number;
  /** DP that the card adds to the Digimon it is linked to. */
  linkDp?: number;
  /** For example "Vaccine". */
  attribute?: string;
  /** For example "Reptile" or "Royal Knight". */
  traits: string[];
  /** In capitals, for example "SR". */
  rarity?: string;
  /** Effect texts, with one effect per line. */
  effects: Partial<Record<EffectKind, string>>;
  /**
   * Every keyword named in the effects, without its value, for example
   * "Blocker" or "Security A. +". The card may have it, give it to others or
   * only refer to it.
   */
  keywords: string[];
};

/** A card as it is in the card list. Lists saved by older app versions have no details. */
export type ListedCard = Card & { details?: CardDetails };

/** Anywhere a full card list can come from (a web API, a bundled file, ...). */
export interface CardSource {
  fetchCards(): Promise<ListedCard[]>;
}
