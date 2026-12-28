import type { Card } from '../cards/types.ts';
import { changeCollection, createCollection, type Collection } from '../collections/collection.ts';

/** What a collection looks like as a file, with its cards from the bottom of the stack up. */
type CollectionFile = { version: 1; id: string; name: string; cards: Card[] };

const isText = (value: unknown) => typeof value === 'string' && value !== '';

export function writeCollectionFile({ id, name, scans }: Collection): string {
  // Always written the same way, so that equal collections have equal files.
  const cards = scans.map(({ card }) => ({ number: card.number, name: card.name }));
  const file: CollectionFile = { version: 1, id, name, cards };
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
    (collection, { number, name }) =>
      changeCollection(collection, { type: 'scanned', card: { number, name } }),
    createCollection(file.id!, file.name!),
  );
}
