import { artOf } from '../cards/cardPhoto.ts';
import { findTcgplayerSet } from '../cards/tcgplayer.ts';

/** Something that TCGplayer sells: one version of a card. */
export type Product = {
  id: number;
  name: string;
  /** The code and name of the set it is sold in, such as "BT-17" and "Secret Crisis". */
  setCode: string;
  setName: string;
  /** The market price in US dollars, or null if there is none. */
  price: number | null;
  hasImage: boolean;
};

/**
 * - A number is the art, as the official card list counts them, where 0 is the normal one.
 * - "leftOut" needs no art: the lowest price of these is good enough for all arts without one.
 * - "compare" needs a look at the image.
 * - "unclear" is worth something, but there is no way to know its art.
 */
export type Match = number | 'leftOut' | 'compare' | 'unclear';

/** The price of a product below this makes little difference, so its image is not needed for it. */
export const MIN_PRICE_TO_COMPARE = 1;

/**
 * Finds out which art each product of a card is, as far as the names tell. Most images don't have
 * to be downloaded because of this. `docs/tcgplayer-arts.md` has the rules and how they were tested.
 */
export function matchByName(
  number: string,
  products: Product[],
  arts: number[],
): Map<number, Match> {
  const sold = products.filter((product) => !isPreRelease(product));
  const plain = sold.filter((product) => !isNamedVersion(product));
  // A Limited Foil of the same set can come before its Alternate Art.
  const ownAlternates = sold.filter(
    (product) => /\((alternate art|limited foil)\)/i.test(product.name) && isOwnSet(product),
  );
  // Plain promos can be a later reprint with another art.
  const isPromo = number.startsWith('P-');
  const hasPlain = !isPromo && plain.length === 1;

  function isOwnSet({ setCode }: Product) {
    return setCode === findTcgplayerSet({ number, name: '' });
  }

  function match(product: Product): Match {
    if (!sold.includes(product)) return 'leftOut';
    if (arts.length === 1) {
      return sold.length === 1 || (plain.length === 1 && plain[0] === product)
        ? arts[0]
        : 'leftOut';
    }
    if (hasPlain && plain[0] === product) return arts[0];
    if (hasPlain && sold.length === 2 && arts.length === 2) return arts[1];
    if (!isPromo && ownAlternates.length === 1 && isAlternateArt(product) && isOwnSet(product)) {
      // A few cards have another art before the one that is sold as "Alternate Art".
      if (arts.includes(1) && artOf({ number, stars: 1 }) === 1) return 1;
    }
    if (/reprint\)/i.test(product.name)) return 'leftOut';
    const isCheap = product.price !== null && product.price < MIN_PRICE_TO_COMPARE;
    if (isCheap && !isWorthNaming(product)) return 'leftOut';
    // These always have a stamp, which the scanner can't see.
    if (/\(judge pack/i.test(product.name)) return 'unclear';
    if (product.hasImage) return 'compare';
    return product.price === null ? 'leftOut' : 'unclear';
  }

  return new Map(products.map((product) => [product.id, match(product)]));
}

/**
 * They have a stamp, and the official card list has no art for them. Named versions are sold in the
 * same sets, such as "Kekkomon (Welcome Tamers Pack Vol.2)", but have an art of their own.
 */
function isPreRelease(product: Product) {
  const { setCode, setName } = product;
  const isInSet = /_(PR|RE)$/.test(setCode) || /(Pre-Release|Event) Cards$/.test(setName);
  return isInSet && !isNamedVersion(product);
}

/** Whether the name says which version it is, such as "Omnimon ACE (Textured)". */
function isNamedVersion({ name }: Product) {
  return name.replace('(X Antibody)', '').includes('(');
}

/** Limited sets and promos often have an art of their own, which is called after them. */
function isWorthNaming({ name, setCode }: Product) {
  return (isLimitedSet(setCode) || setCode === 'D-PR') && !/\(judge pack/i.test(name);
}

/** The limited sets, such as "LM-07", have new arts of cards from other sets. */
export function isLimitedSet(setCode: string): boolean {
  return setCode.startsWith('LM-');
}

function isAlternateArt({ name }: Product) {
  return /\(alternate art\)/i.test(name);
}
