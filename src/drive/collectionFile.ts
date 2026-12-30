import type { Card } from '../cards/types.ts';
import { changeCollection, createCollection, type Collection } from '../collections/collection.ts';

/** What a collection looks like as a file, with its cards from the bottom of the stack up. */
type CollectionFile = {
  version: 1;
  id: string;
  name: string;
  cards: Card[];
  /** Left out unless it is a deck, so that files from before there were decks stay the same. */
  isDeck?: true;
};

const isCount = (value: unknown) => Number.isInteger(value) && Number(value) > 0;
const isText = (value: unknown) => typeof value === 'string' && value !== '';

export function writeCollectionFile({ id, name, scans, isDeck }: Collection): string {
  // Always written the same way, so that equal collections have equal files.
  const cards = scans.map(({ card: { number, name, stars, art } }) => ({
    number,
    name,
    // Left out without any, so that files from before stars were read stay the same.
    ...(stars && { stars }),
    ...(art !== undefined && { art }),
  }));
  const file: CollectionFile = { version: 1, id, name, cards, ...(isDeck && { isDeck }) };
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
  return file.cards.reduce(
    (collection, { number, name, stars, art }) =>
      changeCollection(collection, {
        type: 'scanned',
        card: {
          number,
          name,
          ...((isCount(stars) || stars === 'SP') && { stars }),
          ...((isCount(art) || art === 0) && { art }),
        },
      }),
    createCollection(file.id!, file.name!, [], file.isDeck),
  );
}
