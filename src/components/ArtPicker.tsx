import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { artOf, artPhotoId, CARD_PHOTO_ASPECT_RATIO } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';
import { useCardArts } from '../cards/useCardArts.ts';
import { nameOfArt } from './formatCardNumber.ts';
import { TilePhoto } from './TilePhoto';

type Props = {
  card: Card;
  onPick: (art: number) => void;
};

/** Images of all arts of a card, to pick one with a tap. */
export function ArtPicker({ card, onPick }: Props) {
  const { arts, isLoading } = useCardArts(card);
  return (
    <View style={styles.arts}>
      {arts.map((art) => {
        const photoId = artPhotoId(card.number, art);
        const isSelected = art === artOf(card);
        return (
          <TouchableOpacity
            key={art}
            accessibilityRole="button"
            accessibilityLabel={nameOfArt(art)}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onPick(art)}
            style={[styles.art, isSelected && styles.selected]}
          >
            <View style={styles.photo}>
              {/* The image covers this, unless it is still loading or there is none. */}
              <Text style={styles.name}>{art === 0 ? 'Normal' : `Art ${art}`}</Text>
              <TilePhoto photoId={photoId} />
            </View>
          </TouchableOpacity>
        );
      })}
      {isLoading && <Text style={styles.loading}>Loading other arts…</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  arts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  art: { padding: 2, borderWidth: 2, borderColor: 'transparent', borderRadius: 8 },
  selected: { borderColor: '#ffb545' },
  photo: {
    height: 200,
    aspectRatio: CARD_PHOTO_ASPECT_RATIO,
    justifyContent: 'center',
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#2a3242',
  },
  name: { color: '#ffffff', fontSize: 13, textAlign: 'center' },
  loading: { color: '#b8c0cc', fontSize: 15, marginLeft: 4 },
});
