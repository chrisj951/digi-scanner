import { useRouter } from 'expo-router';

import { countArts, type Place } from '../collections/searchCollections.ts';
import { DeckIcon } from './DeckIcon';
import { fullNameOfArt } from './formatCardNumber.ts';
import { ListRow } from './ListRow';

type Props = { place: Place; cardNumber: string; showArts?: boolean };

/**
 * A collection that contains a card, with the number of copies, and of each art if wanted. Opens
 * their positions in it.
 */
export function PlaceRow({ place: { collection, count }, cardNumber, showArts }: Props) {
  const router = useRouter();
  const arts = showArts ? countArts(collection, cardNumber) : [];
  return (
    <ListRow
      title={collection.name}
      detail={`${count}×`}
      icon={collection.isDeck && <DeckIcon deck={collection} />}
      note={arts.map((art) => `${art.count}× ${fullNameOfArt(cardNumber, art.art)}`).join('\n')}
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
