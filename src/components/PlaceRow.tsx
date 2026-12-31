import { useRouter } from 'expo-router';

import type { Place } from '../collections/searchCollections.ts';
import { ListRow } from './ListRow';

type Props = { place: Place; cardNumber: string };

/** A collection that contains a card, with the number of copies. Opens their positions in it. */
export function PlaceRow({ place: { collection, count }, cardNumber }: Props) {
  const router = useRouter();
  return (
    <ListRow
      title={collection.name}
      detail={`${count}×`}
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
