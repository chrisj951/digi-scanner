import { useState } from 'react';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { findOwnedIn, type Destination, type OwnedCard } from '../collections/ownership.ts';
import { ChoiceDialog, type Choice } from './ChoiceDialog';
import { formatCardNumber } from './formatCardNumber.ts';
import { formatCards } from './formatCount.ts';

type Request = {
  deckId: string;
  /** The cards that leave the deck. */
  scanIds: number[];
  /** Asked instead of where the cards go, such as whether to delete the deck. */
  title?: string;
  onPick: (destination: Destination) => void;
};

type Question = Request & { owned: OwnedCard[] };

/** Asks where owned cards go that leave a deck. Render `picker` for the question. */
export function useDestinationPicker() {
  const { collections, arrangement } = useCollections();
  const [question, setQuestion] = useState<Question | null>(null);
  const targets = arrangement.stacks.filter(({ isDeck }) => !isDeck);

  /** Returns false without asking if no card is owned, or if there is no collection for it. */
  function askDestination(request: Request): boolean {
    const owned = findOwnedIn(collections, request.deckId, request.scanIds);
    if (owned.length === 0 || targets.length === 0) return false;
    setQuestion({ ...request, owned });
    return true;
  }

  function listChoices({ owned, onPick }: Question): Choice[] {
    const isOne = owned.length === 1;
    return [
      ...targets.map(({ id, name }) => ({
        key: `onTop-${id}`,
        title: name,
        note: 'On top of the stack',
        onPress: () => onPick({ type: 'onTop', collectionId: id }),
      })),
      {
        key: 'nowhere',
        title: 'None',
        note: `You no longer have ${isOne ? 'it' : 'them'}, for example because you gave ${isOne ? 'it' : 'them'} away`,
        onPress: () => onPick({ type: 'nowhere' }),
      },
    ];
  }

  function renderPicker(asked: Question) {
    const { owned, title } = asked;
    const [{ card }] = owned;
    const name = `${toTcgplayerName(card)}, ${formatCardNumber(card)}`;
    return (
      <ChoiceDialog
        title={title ?? `Put ${toTcgplayerName(card)} in which collection?`}
        message={
          title
            ? `Choose where to put ${owned.length === 1 ? name : `the ${formatCards(owned.length)} that you own`}.`
            : name
        }
        choices={listChoices(asked)}
        onClose={() => setQuestion(null)}
      />
    );
  }

  return { askDestination, picker: question && renderPicker(question) };
}
