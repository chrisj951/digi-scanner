import { useState } from 'react';

import { artOf } from '../cards/cardPhoto.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import {
  findInOtherArt,
  findInOtherDecks,
  findSpares,
  type ArtExchange,
  type FillSource,
  type OwnedCard,
} from '../collections/ownership.ts';
import { ChoiceDialog, type Choice } from './ChoiceDialog';
import { formatCardNumber } from './formatCardNumber.ts';
import { formatCards } from './formatCount.ts';

type Question = {
  deck: Collection;
  /** The cards in the deck that don't have the new art. */
  originals: OwnedCard[];
  scanIds: number[];
  art: number;
  /** What happened to them. Null until that is answered. */
  original: ArtExchange['original'] | null;
  /** Where the new cards are from, for as many as that is known. */
  sources: FillSource[];
};

/**
 * Picks another art for cards. In a deck, it asks what happened to the original cards, and where
 * the new ones are from if those are there now. Nothing changes before all is answered. Render
 * `picker` for the questions.
 */
export function useArtExchange() {
  const { collections, arrangement, change, exchange } = useCollections();
  const [question, setQuestion] = useState<Question | null>(null);

  function pickArt(stack: Collection, scanIds: number[], art: number) {
    const originals = stack.isDeck ? findInOtherArt(collections, stack.id, scanIds, art) : [];
    // Without another card in the deck, only what it asks for changes.
    if (originals.length === 0) return change(stack.id, { type: 'artSwapped', scanIds, art });
    setQuestion({ deck: stack, originals, scanIds, art, original: null, sources: [] });
  }

  function finish({ deck, scanIds, art, sources }: Question, original: ArtExchange['original']) {
    exchange(deck.id, { scanIds, art, original, sources });
  }

  function listOriginalChoices(asked: Question): Choice[] {
    const isOne = asked.originals.length === 1;
    const [it, is] = isOne ? ['it', 'is'] : ['them', 'are'];
    return [
      {
        key: 'kept',
        title: 'Still in the deck',
        note: `You want the other art, but ${isOne ? 'this one' : 'these'} ${is} there for now`,
        onPress: () => finish(asked, { type: 'kept' }),
      },
      {
        key: 'corrected',
        title: 'It was this art all along',
        note: 'Only corrects the art. No card moves',
        onPress: () => finish(asked, { type: 'corrected' }),
      },
      ...arrangement.stacks
        .filter(({ isDeck }) => !isDeck)
        .map(({ id, name }) => ({
          key: `onTop-${id}`,
          title: name,
          note: 'On top of the stack',
          onPress: () => setQuestion({ ...asked, original: { type: 'onTop', collectionId: id } }),
        })),
      {
        key: 'nowhere',
        title: 'None',
        note: `You no longer have ${it}, for example because you gave ${it} away`,
        onPress: () => setQuestion({ ...asked, original: { type: 'nowhere' } }),
      },
    ];
  }

  function listSourceChoices(asked: Question, original: ArtExchange['original']): Choice[] {
    const { deck, originals, art, sources } = asked;
    const { number } = originals[0].card;
    const needed = originals.length - sources.length;
    /** Takes as many as there are, and asks again for the rest. */
    const takeFrom = (source: FillSource, available = needed) => {
      const taken = Array.from({ length: Math.min(needed, available) }, () => source);
      const next = { ...asked, sources: [...sources, ...taken] };
      if (next.sources.length < originals.length) setQuestion(next);
      else finish(next, original);
    };
    const hasArt = (card: Card) => artOf(card) === art;
    const places = [
      ...findSpares(collections, number).map(({ collection, scans }) => ({
        type: 'collection' as const,
        collection,
        count: scans.filter(({ card }) => hasArt(card)).length,
      })),
      ...findInOtherDecks(collections, deck.id, number).map((other) => ({
        type: 'deck' as const,
        collection: other.deck,
        count: other.cards.filter(({ card }) => hasArt(card)).length,
      })),
    ].filter(
      ({ collection, count }) =>
        count > 0 &&
        !sources.some((source) => source.type !== 'new' && source.id === collection.id),
    );
    return [
      ...places.map(({ type, collection: { id, name }, count }) => ({
        key: id,
        title: `${type === 'deck' ? 'Move' : 'Take'} from ${name}`,
        detail: `${count}×`,
        note: type === 'deck' ? 'That deck still lists it, as being in another deck' : undefined,
        onPress: () => takeFrom({ type, id }, count),
      })),
      {
        key: 'new',
        title: 'Add a card I bought',
        note: 'It was in none of your collections',
        onPress: () => takeFrom({ type: 'new' }),
      },
      {
        key: 'missing',
        title: 'I don’t have it yet',
        note: 'The deck misses it',
        onPress: () => finish(asked, original),
      },
    ];
  }

  function renderPicker(asked: Question) {
    const { originals, art, original, sources } = asked;
    const [{ card }] = originals;
    const count = original ? originals.length - sources.length : originals.length;
    const shown = original ? { number: card.number, name: card.name, art } : card;
    const name = `${toTcgplayerName(shown)}, ${formatCardNumber(shown)}`;
    return (
      <ChoiceDialog
        title={original ? 'Where is the new card from?' : 'What happened to the original card?'}
        message={count === 1 ? name : `${name}, ${formatCards(count)}`}
        choices={original ? listSourceChoices(asked, original) : listOriginalChoices(asked)}
        onClose={() => setQuestion(null)}
      />
    );
  }

  return { pickArt, picker: question && renderPicker(question) };
}
