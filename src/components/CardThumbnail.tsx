import { StyleSheet, View } from 'react-native';

import { CARD_PHOTO_ASPECT_RATIO, photoIdOf } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';
import { OwnedBadge } from './OwnedBadge';
import { TilePhoto } from './TilePhoto';

type Props = {
  /** Without a card, only its place is there. */
  card: Card | null;
  /** For rows that are taller than those of cards. */
  isLarge?: boolean;
  /** How many copies are owned, shown on the image. */
  ownedCount?: number;
};

/** The small image of a card in a row of a list. */
export function CardThumbnail({ card, isLarge, ownedCount = 0 }: Props) {
  const photoId = card && photoIdOf(card);
  return (
    <View>
      <View style={[styles.photo, isLarge && styles.largePhoto]}>
        {photoId && <TilePhoto key={photoId} photoId={photoId} />}
      </View>
      <OwnedBadge count={ownedCount} style={styles.badge} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Reaches into the padding of the row, so that the image doesn't make it taller. The background
  // shows the card's place while the image loads.
  photo: {
    height: 50,
    aspectRatio: CARD_PHOTO_ASPECT_RATIO,
    marginVertical: -6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: '#2a3242',
  },
  badge: { top: -10, right: -6 },
  largePhoto: { height: 75, borderRadius: 4 },
});
