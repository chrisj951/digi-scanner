import { artOf } from '../cards/cardPhoto.ts';
import { findTcgplayerProduct } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { writeTcgplayerLine } from './exportCards.ts';

type Copies = { card: Card; count: number };

/** What Mass Entry needs to find these copies, or null if TCGplayer can't be told which art it is. */
export function writeCartLine({ card, count }: Copies): string | null {
  const art = artOf(card);
  const product = findTcgplayerProduct(card.number, art);
  if (product) return `${count}-${product}`;
  // A name stands for the normal art, so it would put the wrong card in the cart for others.
  return art === 0 ? writeTcgplayerLine({ card, count }) : null;
}

/** Opens Mass Entry on TCGplayer with these lines filled in, which adds them to the cart there. */
export function tcgplayerCartUrl(lines: string[]): string {
  const query = `productline=${encodeURIComponent('Digimon Card Game')}`;
  return `https://www.tcgplayer.com/massentry?${query}&c=${encodeURIComponent(lines.join('||'))}`;
}
