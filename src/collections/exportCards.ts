import { findTcgplayerSet, toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';

export type ExportFormat = 'tcgplayer' | 'digimonCardIoDeck' | 'digimonCardIoCollection';

export type CardExport = {
  text: string;
  /** How many cards the text contains, counting every copy. */
  cardCount: number;
  /** Cards that the format can't describe. */
  leftOut: Card[];
};

type Line = { card: Card; count: number };

/**
 * Writes cards as a list that another website can read. These lists have one
 * line per card with its number of copies, so they can't hold the stack's order.
 */
export function exportCards(cards: Card[], format: ExportFormat): CardExport {
  const written = format === 'digimonCardIoCollection' ? ['card_id,quantity,edition'] : [];
  const leftOut: Card[] = [];
  let cardCount = 0;
  for (const line of countCopies(cards)) {
    const text = writeLine(line, format);
    if (text === null) {
      leftOut.push(line.card);
    } else {
      written.push(text);
      cardCount += line.count;
    }
  }
  return { text: written.join('\n'), cardCount, leftOut };
}

/** Each different card once, in the order they first appear. */
function countCopies(cards: Card[]): Line[] {
  const lines = new Map<string, Line>();
  for (const card of cards) {
    const line = lines.get(card.number);
    if (line) line.count++;
    else lines.set(card.number, { card, count: 1 });
  }
  return [...lines.values()];
}

/** A line for Mass Entry, or null if the card's set is not known there. */
export function writeTcgplayerLine({ card, count }: Line): string | null {
  // Without the set, TCGplayer might pick another card with the same name.
  const set = findTcgplayerSet(card);
  return set ? `${count} ${toTcgplayerName(card)} [${set}] ${card.number}` : null;
}

function writeLine({ card, count }: Line, format: ExportFormat): string | null {
  switch (format) {
    case 'tcgplayer':
      return writeTcgplayerLine({ card, count });
    case 'digimonCardIoDeck':
      return `${count} ${card.name} ${card.number}`;
    case 'digimonCardIoCollection':
      return `${card.number},${count},Normal`;
  }
}
