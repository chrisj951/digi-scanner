/** How many stars are printed next to a card's rarity, or "SP" if that is in their place. */
export type Stars = number | 'SP';

export type Card = {
  /** Printed card number, for example "BT1-010". Unique per card. */
  number: string;
  name: string;
  /**
   * Marks alternate arts. Only scanned cards have this, and only if there are stars or "SP".
   */
  stars?: Stars;
  /**
   * The art that was picked by hand or recognized by the scanner, as the official card list
   * counts them, where 0 is the normal one. It selects the image instead of the stars, which are
   * kept. Left out if it makes no difference.
   */
  art?: number;
};

/** "Dual" cards are both a Digimon and an Option. */
export type CardType = (typeof CARD_TYPES)[number];
export const CARD_TYPES = ['Digimon', 'Digi-Egg', 'Tamer', 'Option', 'Dual'] as const;

export type CardColor = (typeof CARD_COLORS)[number];
/** In the order in which card lists usually have them. */
export const CARD_COLORS = ['Red', 'Blue', 'Yellow', 'Green', 'Black', 'Purple', 'White'] as const;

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
  /** Special ways to play the card, such as DigiXros, Assembly and Link. */
  | 'requirements';

/** A special way to digivolve into a card, besides the usual one from the level below. */
export type AlternateDigivolution = {
  /** Missing if it is not one fixed number. */
  cost?: number;
  /** All of what is printed, including the cost, with one sentence per line. */
  text: string;
};

/** What is printed on a card. Values that a card doesn't have are left out. */
export type CardDetails = {
  type: CardType;
  /** Main color first. At most two if the card is not in the list of Aegis. */
  colors: CardColor[];
  /** Some Digimon and Digi-Eggs have no level. */
  level?: number;
  dp?: number;
  /**
   * The use cost for options, and for dual cards that of their Option half, as they can't be played
   * and have a "D" in place of a play cost.
   */
  playCost?: number;
  /** Only the first of the usual costs, as cards with two colors have one for each. */
  digivolveCost?: number;
  /**
   * Such as "[Digivolve] [Agumon]: Cost 2", and DNA and Burst Digivolve. Lists saved by older app
   * versions have them among the requirements instead.
   */
  alternateDigivolutions?: AlternateDigivolution[];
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
  /** A source that combines others can use the saved cards in place of one that is unavailable. */
  fetchCards(saved?: ListedCard[]): Promise<ListedCard[]>;
}
