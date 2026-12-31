import { StyleSheet, View } from 'react-native';

import { CARD_PHOTO_ASPECT_RATIO, photoIdOf } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';
import { TilePhoto } from './TilePhoto';

/** The small image of a card in a row of a list. Without a card, only its place is there. */
export function CardThumbnail({ card }: { card: Card | null }) {
  const photoId = card && photoIdOf(card);
  return (
    <View style={styles.photo}>{photoId && <TilePhoto key={photoId} photoId={photoId} />}</View>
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
});
