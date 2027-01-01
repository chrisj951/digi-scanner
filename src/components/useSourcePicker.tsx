import { useState } from 'react';

import { photoIdOf } from '../cards/cardPhoto.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { useCollections } from '../collections/CollectionsProvider';
import {
  findInOtherDecks,
  findSpares,
  planMove,
  type PlannedCard,
} from '../collections/ownership.ts';
import { countArts, type Place } from '../collections/searchCollections.ts';
import { ChoiceDialog, type Choice } from './ChoiceDialog';
import { formatCardNumber, fullNameOfArt } from './formatCardNumber.ts';

type Question = {
  card: Card;
  /** The collections to take it from. Without any, it can be moved from one of the other decks. */
  places: Place[];
  otherDecks: ReturnType<typeof findInOtherDecks>;
  /** Receives how to add the card. */
  onPick: (planned: PlannedCard) => void;
};

const planNow = (card: Card, takenFromId?: string): PlannedCard => ({
  card,
  plannedAt: Date.now(),
  takenFromId,
});

/**
 * Asks which collection to take a card from that is added to a deck, if several have it, or whether
 * to move it if only other decks do. Render `picker` for the question.
 */
export function useSourcePicker() {
  const { collections, findShown, change } = useCollections();
  const [question, setQuestion] = useState<Question | null>(null);

  /** Canceling gives nothing. */
  function pickSource(deckId: string, card: Card, onPick: Question['onPick']) {
    const places = findSpares(collections, card.number);
    const otherDecks =
      places.length === 0 ? findInOtherDecks(collections, deckId, card.number) : [];
    if (places.length > 1 || otherDecks.length > 0) {
      setQuestion({ card, places, otherDecks, onPick });
    } else onPick(planNow(card, places[0]?.collection.id));
  }

  function listMoves({ card, otherDecks, onPick }: Question): Choice[] {
    const moves = otherDecks.map(({ deck, cards }) => ({
      key: deck.id,
      title: `Move from ${deck.name}`,
      detail: `${cards.length}×`,
      note: 'Removes one copy from that deck',
      onPress: () => {
        const isSameArt = (owned: { card: Card }) => photoIdOf(owned.card) === photoIdOf(card);
        const moved = cards.find(isSameArt) ?? cards[0];
        change(deck.id, { type: 'removed', scanId: moved.scanId });
        onPick(planMove(card, moved));
      },
    }));
    const keep = {
      key: 'keep',
      title: 'Add without moving',
      note: 'Marks it as being in another deck',
      onPress: () => onPick(planNow(card)),
    };
    return [...moves, keep];
  }

  function describe({ card }: Question, { collection, scans }: Place): string {
    const arts = countArts(scans).map(
      ({ art, count }) => `${count}× ${fullNameOfArt(card.number, art)}`,
    );
    // The same one that leaves the collection.
    const taken = scans.find((scan) => photoIdOf(scan.card) === photoIdOf(card)) ?? scans[0];
    const shown = findShown(collection.id)!.scans;
    const position = shown.findIndex(({ id }) => id === taken.id) + 1;
    return [...arts, `Takes card ${position} of ${shown.length}`].join('\n');
  }

  const picker = question && (
    <ChoiceDialog
      title={
        question.places.length > 0
          ? `Take ${toTcgplayerName(question.card)} from which collection?`
          : `${toTcgplayerName(question.card)} is in another deck`
      }
      message={formatCardNumber(question.card)}
      choices={
        question.places.length === 0
          ? listMoves(question)
          : question.places.map((place) => ({
              key: place.collection.id,
              title: place.collection.name,
              detail: `${place.scans.length}×`,
              note: describe(question, place),
              onPress: () => question.onPick(planNow(question.card, place.collection.id)),
            }))
      }
      onClose={() => setQuestion(null)}
    />
  );
  return { pickSource, picker };
}
