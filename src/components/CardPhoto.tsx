import { useState } from 'react';
import { Image, StyleSheet, Text } from 'react-native';

import { CARD_PHOTO_ASPECT_RATIO, cardPhotoUrl } from '../cards/cardPhoto.ts';

/** A picture of a card, loaded from the internet. */
export function CardPhoto({ number }: { number: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <Text style={styles.message}>
        No picture to show. You may be offline, or there is none for this card yet.
      </Text>
    );
  }
  return (
    <Image
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Picture of ${number}`}
      source={{ uri: cardPhotoUrl(number) }}
      resizeMode="contain"
      onError={() => setFailed(true)}
      style={styles.photo}
    />
  );
}

const styles = StyleSheet.create({
  // The background shows the card's place while the picture loads.
  photo: {
    width: '100%',
    maxWidth: 430,
    aspectRatio: CARD_PHOTO_ASPECT_RATIO,
    alignSelf: 'center',
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: '#2a3242',
  },
  message: { color: '#b8c0cc', fontSize: 16, marginBottom: 16 },
});
