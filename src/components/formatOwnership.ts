import type { CopySource, OwnedCopies } from '../collections/ownership.ts';

const formatDecks = (names: string[]) =>
  `in ${names.length === 1 ? 'another deck' : 'other decks'} (${names.join(', ')})`;

/** Says which copies in a deck are not simply there, one line for each reason. */
export function describeSources(sources: CopySource[]): string[] {
  const count = (from: CopySource['from']) =>
    sources.filter((source) => source.from === from).length;
  const inOtherDeck = sources.find((source) => source.from === 'otherDeck');
  const inCollection = sources.find((source) => source.from === 'collection');
  return [
    count('otherArt') > 0 && `${count('otherArt')} owned in another art`,
    inCollection &&
      `${count('collection')} to take from ${inCollection.collectionNames.join(' or ')}`,
    inOtherDeck && `${count('otherDeck')} ${formatDecks(inOtherDeck.deckNames)}`,
    count('unowned') > 0 && `${count('unowned')} unowned`,
  ].filter((line) => typeof line === 'string');
}

/** Says how many copies there are to put in a deck. */
export function describeOwned({ count, inOtherDecks, deckNames }: OwnedCopies): string {
  if (count === 0) return 'Unowned';
  const owned = `${count} owned`;
  return inOtherDecks > 0 ? `${owned}, ${inOtherDecks} ${formatDecks(deckNames)}` : owned;
}

/** Says which deck an owned card is in. */
export const describeDeck = (deckName: string) => `In deck: ${deckName}`;
