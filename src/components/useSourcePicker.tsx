import { useState } from 'react';

import { photoIdOf } from '../cards/cardPhoto.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import type { CollectionChange, Scan } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import {
  findInOtherDecks,
  findSpares,
  pickCopyToMove,
  planMove,
  type OwnedCard,
  type PlannedCard,
} from '../collections/ownership.ts';
import { countArts, type Place } from '../collections/searchCollections.ts';
import { ChoiceDialog, type Choice } from './ChoiceDialog';
import { formatCardNumber, fullNameOfArt } from './formatCardNumber.ts';

type Question = {
  card: Card;
  /** How many copies still need a source. */
  count: number;
  /** The collections to take it from. Without any, it can be moved from one of the other decks. */
  places: Place[];
  otherDecks: ReturnType<typeof findInOtherDecks>;
  /** The copies that have a source already. */
  planned: PlannedCard[];
  /** Which of those leave another deck, once all copies have a source. */
  moves: { deckId: string; scanId: number }[];
  /** Receives how to add each copy. */
  onPick: (planned: PlannedCard[]) => void;
};

const planNow = (card: Card, takenFromId?: string): PlannedCard => ({
  card,
  plannedAt: Date.now(),
  takenFromId,
});

const planMoveNow = (card: Card, owned: OwnedCard): PlannedCard => ({
  ...planMove(card, owned, Date.now()),
  isMoved: true,
});
const moveOutNow = (scanId: number): CollectionChange => ({
  type: 'movedOut',
  scanId,
  now: Date.now(),
});

/** The cards that leave a collection for this one: the lowest ones, those in the same art first. */
function findTaken({ card, count }: Question, { scans }: Place): Scan[] {
  const isSameArt = (scan: Scan) => photoIdOf(scan.card) === photoIdOf(card);
  const sameArt = scans.filter(isSameArt);
  return [...sameArt, ...scans.filter((scan) => !isSameArt(scan))].slice(0, count);
}

/**
 * Asks which collection to take a card from that is added to a deck, if several have it, or whether
 * to move it if only other decks do. Each gives as many copies as it has, and the question is asked
 * again for the rest. Nothing changes before all copies have a source. Render `picker` for it.
 */
export function useSourcePicker() {
  const { collections, findShown, change } = useCollections();
  const [question, setQuestion] = useState<Question | null>(null);

  /** Canceling gives nothing, also if some copies had a source already. */
  function pickSource(deckId: string, card: Card, count: number, onPick: Question['onPick']) {
    proceed({
      card,
      count,
      places: findSpares(collections, card.number),
      otherDecks: findInOtherDecks(collections, deckId, card.number),
      planned: [],
      moves: [],
      onPick,
    });
  }

  /** Asks for the next copies if there is a choice, and finishes once all have a source. */
  function proceed(next: Question) {
    const { count, places, otherDecks } = next;
    if (count > 0 && places.length === 1) takeFrom(next, places[0]);
    else if (count > 0 && places.length + otherDecks.length > 0) setQuestion(next);
    else finish(next);
  }

  function takeFrom(asked: Question, place: Place) {
    const taken = findTaken(asked, place);
    proceed({
      ...asked,
      count: asked.count - taken.length,
      places: asked.places.filter((other) => other !== place),
      planned: [...asked.planned, ...taken.map(() => planNow(asked.card, place.collection.id))],
    });
  }

  function moveFrom(asked: Question, source: Question['otherDecks'][number]) {
    const { card, count } = asked;
    const moved: OwnedCard[] = [];
    let left = source.cards;
    while (moved.length < count && left.length > 0) {
      const next = pickCopyToMove(left, card);
      moved.push(next);
      left = left.filter((other) => other !== next);
    }
    proceed({
      ...asked,
      count: count - moved.length,
      otherDecks: asked.otherDecks.filter((other) => other !== source),
      planned: [...asked.planned, ...moved.map((owned) => planMoveNow(card, owned))],
      moves: [...asked.moves, ...moved.map(({ scanId }) => ({ deckId: source.deck.id, scanId }))],
    });
  }

  /** Adds the copies that are left without a card for them. */
  function finish({ card, count, planned, moves, onPick }: Question) {
    for (const { deckId, scanId } of moves) change(deckId, moveOutNow(scanId));
    onPick([...planned, ...Array.from({ length: count }, () => planNow(card))]);
  }

  function listMoves(asked: Question): Choice[] {
    const moves = asked.otherDecks.map((source) => ({
      key: source.deck.id,
      title: `Move from ${source.deck.name}`,
      detail: `${source.cards.length}×`,
      note: 'That deck still lists it, as being in another deck',
      onPress: () => moveFrom(asked, source),
    }));
    const keep = {
      key: 'keep',
      title: 'Add without moving',
      note: 'Marks it as being in another deck',
      onPress: () => finish(asked),
    };
    return [...moves, keep];
  }

  function describe(asked: Question, place: Place): string {
    const arts = countArts(place.scans).map(
      ({ art, count }) => `${count}× ${fullNameOfArt(asked.card.number, art)}`,
    );
    // The same ones that leave the collection.
    const taken = new Set(findTaken(asked, place).map(({ id }) => id));
    const shown = findShown(place.collection.id)!.scans;
    const positions = shown.flatMap(({ id }, index) => (taken.has(id) ? [index + 1] : []));
    const cards = positions.length === 1 ? 'card' : 'cards';
    return [...arts, `Takes ${cards} ${positions.join(', ')} of ${shown.length}`].join('\n');
  }

  const picker = question && (
    <ChoiceDialog
      title={
        question.places.length > 0
          ? `Take ${toTcgplayerName(question.card)} from which collection?`
          : `${toTcgplayerName(question.card)} is in another deck`
      }
      message={
        question.count > 1
          ? `${formatCardNumber(question.card)}, ${question.count} copies to add`
          : formatCardNumber(question.card)
      }
      choices={
        question.places.length === 0
          ? listMoves(question)
          : question.places.map((place) => ({
              key: place.collection.id,
              title: place.collection.name,
              detail: `${place.scans.length}×`,
              note: describe(question, place),
              onPress: () => takeFrom(question, place),
            }))
      }
      onClose={() => setQuestion(null)}
    />
  );
  return { pickSource, picker };
}
