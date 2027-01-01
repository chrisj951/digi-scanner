import { useRouter } from 'expo-router';

import { useCollections } from '../collections/CollectionsProvider';
import { findCopySources } from '../collections/ownership.ts';
import { countArts, type Place } from '../collections/searchCollections.ts';
import { DeckIcon } from './DeckIcon';
import { fullNameOfArt } from './formatCardNumber.ts';
import { describeSources } from './formatOwnership.ts';
import { ListRow } from './ListRow';

type Props = { place: Place; cardNumber: string; showArts?: boolean };

/**
 * A collection that contains a card, with the number of copies, and of each art if wanted. For a
 * deck, it also says which of them are not owned. Opens their positions in it.
 */
export function PlaceRow({ place: { collection, scans }, cardNumber, showArts }: Props) {
  const router = useRouter();
  const { collections } = useCollections();
  const notes: string[] = [];
  if (showArts) {
    const arts = countArts(scans);
    notes.push(...arts.map(({ art, count }) => `${count}× ${fullNameOfArt(cardNumber, art)}`));
  }
  if (showArts && collection.isDeck) {
    const sources = findCopySources(collections, collection);
    notes.push(...describeSources(scans.map(({ id }) => sources.get(id)!)));
  }
  return (
    <ListRow
      title={collection.name}
      detail={`${scans.length}×`}
      icon={collection.isDeck && <DeckIcon deck={collection} />}
      note={notes.join('\n')}
      onPress={() =>
        // The place of a card means nothing in a deck.
        router.push(
          collection.isDeck
            ? `/collection/${collection.id}`
            : `/collection/${collection.id}/card/${encodeURIComponent(cardNumber)}`,
        )
      }
    />
  );
}
