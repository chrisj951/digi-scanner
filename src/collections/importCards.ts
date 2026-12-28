import type { CardCatalog } from '../cards/CardCatalog.ts';
import { findTcgplayerSet, toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';

export type CardImport = {
  /** Every copy of every card, in the order of the list. */
  cards: Card[];
  /** Lines without a known card or a usable quantity. */
  unreadable: string[];
};

/** Guards against another number, such as a product id, being read as a quantity. */
const MAX_COPIES = 999;

const CARD_NUMBER = /(?<![A-Z0-9])[A-Z]{1,3}\d{0,2}-\d{2,3}(?![A-Z0-9])/gi;
const QUANTITY_COLUMN = /^(quantity|qty|count)$/i;

/**
 * Reads the lists of TCGplayer and digimoncard.io: "2 Agumon [BT-17] BT17-007",
 * "2 Agumon BT17-007", or CSV with a card number and a quantity.
 */
export function importCards(text: string, catalog: CardCatalog): CardImport {
  const cards: Card[] = [];
  const unreadable: string[] = [];
  const findByName = createNameLookup(catalog);
  let quantityColumn = -1;

  for (const line of text.split(/\r?\n/).map((other) => other.trim())) {
    if (line === '' || line.startsWith('//')) continue;
    const cells = splitCells(line);
    const headerColumn = cells.findIndex((cell) => QUANTITY_COLUMN.test(cell));
    if (headerColumn !== -1) {
      quantityColumn = headerColumn;
      continue;
    }
    const card = findByNumber(line, catalog) ?? findByName(line);
    const count = quantityColumn === -1 ? readCount(line, cells) : toCount(cells[quantityColumn]);
    if (card && count >= 1 && count <= MAX_COPIES) {
      for (let copy = 0; copy < count; copy++) cards.push(card);
    } else {
      unreadable.push(line);
    }
  }
  return { cards, unreadable };
}

/** Whether a text is a list like the ones above, even if its line breaks were lost. */
export function looksLikeCardList(text: string): boolean {
  const count = text.match(CARD_NUMBER)?.length ?? 0;
  return count > 1 || (count === 1 && /^\d+\s*x?\s/i.test(text));
}

function findByNumber(line: string, catalog: CardCatalog): Card | undefined {
  // The set code in brackets can look like a card number. The number comes after the name.
  const number = line
    .replace(/\[[^\]]*\]/g, ' ')
    .match(CARD_NUMBER)
    ?.at(-1);
  return number === undefined ? undefined : catalog.findByNumber(number);
}

/** Finds the card of a TCGplayer line without a number, unless several cards match. */
function createNameLookup(catalog: CardCatalog): (line: string) => Card | undefined {
  let cardsByName: Map<string, Card[]> | undefined;
  return (line) => {
    cardsByName ??= groupByName(catalog.cards);
    const [, name, set] = line.match(/^(?:\d+\s*x?\s+)?(.+?)(?:\s*\[([^\]]*)\])?$/is)!;
    const matches = (cardsByName.get(name.toLowerCase()) ?? []).filter(
      (card) => set === undefined || findTcgplayerSet(card) === set.toUpperCase(),
    );
    return matches.length === 1 ? matches[0] : undefined;
  };
}

function groupByName(cards: Card[]): Map<string, Card[]> {
  const groups = new Map<string, Card[]>();
  for (const card of cards) {
    const name = toTcgplayerName(card).toLowerCase();
    groups.set(name, [...(groups.get(name) ?? []), card]);
  }
  return groups;
}

/** The quantity comes first, or right after the card number in CSV. Without one, it is 1. */
function readCount(line: string, cells: string[]): number {
  const first = line.match(/^(\d+)\s*x?[\s,]/i);
  if (first) return Number(first[1]);
  const numberColumn = cells.findIndex((cell) => cell.match(CARD_NUMBER) !== null);
  return numberColumn !== -1 && cells.length > numberColumn + 1
    ? toCount(cells[numberColumn + 1])
    : 1;
}

/** NaN if the cell is missing or not a whole number. */
function toCount(cell: string | undefined): number {
  return cell !== undefined && /^\d+$/.test(cell) ? Number(cell) : NaN;
}

/** Splits CSV, or cells copied from a spreadsheet, which are separated by tabs. */
function splitCells(line: string): string[] {
  // Only at separators that are followed by complete pairs of quotes.
  const separator = line.includes('\t') ? /\t/ : /,(?=(?:[^"]*"[^"]*")*[^"]*$)/;
  return line.split(separator).map((cell) => cell.trim().replace(/^"(.*)"$/, '$1'));
}
