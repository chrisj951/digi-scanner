import type { Card } from '../cards/types.ts';
import { changeCollection, createCollection, type Collection } from '../collections/collection.ts';
import { isDeckColor, type DeckColor } from '../collections/deckColors.ts';

/** Cards that were added to a deck by name have the time of that, and where they were taken from. Left out for others. */
type FileCard = Card & { plannedAt?: number; takenFromId?: string };

/** What a collection looks like as a file, with its cards from the bottom of the stack up. */
type CollectionFile = {
  version: 1;
  id: string;
  name: string;
  cards: FileCard[];
  /** Left out unless it is a deck, so that files from before there were decks stay the same. */
  isDeck?: true;
  /** Left out unless one was picked. */
  deckColor?: DeckColor;
  /** The place in the stack of the card that was picked as the picture. Left out without one. */
  primaryPosition?: number;
};

const isCount = (value: unknown) => Number.isInteger(value) && Number(value) > 0;
const isText = (value: unknown) => typeof value === 'string' && value !== '';

export function writeCollectionFile({
  id,
  name,
  scans,
  isDeck,
  deckColor,
  primaryScanId,
}: Collection): string {
  // Always written the same way, so that equal collections have equal files.
  const cards = scans.map(({ card: { number, name, stars, art }, plannedAt, takenFromId }) => ({
    number,
    name,
    // Left out without any, so that files from before stars were read stay the same.
    ...(stars && { stars }),
    ...(art !== undefined && { art }),
    ...(plannedAt !== undefined && { plannedAt }),
    ...(takenFromId && { takenFromId }),
  }));
  const primaryPosition = scans.findIndex((scan) => scan.id === primaryScanId) + 1;
  const file: CollectionFile = {
    version: 1,
    id,
    name,
    cards,
    ...(isDeck && { isDeck }),
    ...(deckColor && { deckColor }),
    ...(primaryPosition > 0 && { primaryPosition }),
  };
  return JSON.stringify(file);
}

/** Fails if the content is not a complete collection, since files can be edited on Drive. */
export function readCollectionFile(content: string): Collection {
  const file: Partial<CollectionFile> | null = JSON.parse(content);
  if (
    file?.version !== 1 ||
    !isText(file.id) ||
    !isText(file.name) ||
    !Array.isArray(file.cards) ||
    !file.cards.every((card) => isText(card?.number) && isText(card?.name))
  ) {
    throw new Error('The file is not a collection');
  }
  const empty = createCollection(file.id!, file.name!, [], file.isDeck);
  const collection = file.cards.reduce(
    (collection, { number, name, stars, art, plannedAt, takenFromId }) =>
      changeCollection(collection, {
        type: 'scanned',
        card: {
          number,
          name,
          ...((isCount(stars) || stars === 'SP') && { stars }),
          ...((isCount(art) || art === 0) && { art }),
        },
        ...((isCount(plannedAt) || plannedAt === 0) && { plannedAt }),
        ...(isText(takenFromId) && { takenFromId }),
      }),
    isDeckColor(file.deckColor) ? { ...empty, deckColor: file.deckColor } : empty,
  );
  const primary = collection.scans[Number(file.primaryPosition) - 1];
  return primary
    ? changeCollection(collection, { type: 'primaryPicked', scanId: primary.id })
    : collection;
}
