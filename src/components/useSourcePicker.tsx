import { useState } from 'react';

import { photoIdOf } from '../cards/cardPhoto.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { findSpares } from '../collections/ownership.ts';
import { countArts, type Place } from '../collections/searchCollections.ts';
import { ChoiceDialog } from './ChoiceDialog';
import { formatCardNumber, fullNameOfArt } from './formatCardNumber.ts';

type Question = { card: Card; places: Place[]; onPick: (takenFromId?: string) => void };

/**
 * Asks which collection to take a card from that is added to a deck, if several have it. Render
 * `picker` for the question.
 */
export function useSourcePicker() {
  const { collections, findShown } = useCollections();
  const [question, setQuestion] = useState<Question | null>(null);

  /** Gives the id of the collection, or none if no copy is left. Canceling gives nothing. */
  function pickSource(card: Card, onPick: Question['onPick']) {
    const places = findSpares(collections, card.number);
    if (places.length > 1) setQuestion({ card, places, onPick });
    else onPick(places[0]?.collection.id);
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
      title={`Take ${toTcgplayerName(question.card)} from which collection?`}
      message={formatCardNumber(question.card)}
      choices={question.places.map((place) => ({
        key: place.collection.id,
        title: place.collection.name,
        detail: `${place.scans.length}×`,
        note: describe(question, place),
        onPress: () => question.onPick(place.collection.id),
      }))}
      onClose={() => setQuestion(null)}
    />
  );
  return { pickSource, picker };
}
