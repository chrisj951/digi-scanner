import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { artOf, artPhotoId, CARD_PHOTO_ASPECT_RATIO } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';
import { useCardArts } from '../cards/useCardArts.ts';
import { nameOfArt } from './formatCardNumber.ts';
import { TilePhoto } from './TilePhoto';

type Props = {
  card: Card;
  /** Left out if there is no card to pick an art for. */
  onPick?: (art: number) => void;
};

/**
 * Small images of all arts of a card, to pick one with a tap. The card's own art is always there,
 * so that finding the others doesn't move what is below them.
 */
export function ArtPicker({ card, onPick }: Props) {
  const { arts, isLoading } = useCardArts(card);
  return (
    <ScrollView
      key={card.number} // Starts at the first art of each card.
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={[styles.picker, !onPick && styles.disabled]}
      contentContainerStyle={styles.arts}
    >
      {arts.map((art) => {
        const photoId = artPhotoId(card.number, art);
        const isSelected = art === artOf(card);
        return (
          <TouchableOpacity
            key={art}
            accessibilityRole="button"
            accessibilityLabel={nameOfArt(art)}
            accessibilityState={{ selected: isSelected }}
            disabled={!onPick}
            onPress={onPick && (() => onPick(art))}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  picker: { flexGrow: 0, flexShrink: 0 },
  disabled: { opacity: 0.35 },
  arts: { alignItems: 'center', gap: 4 },
  art: { padding: 2, borderWidth: 2, borderColor: 'transparent', borderRadius: 8 },
  selected: { borderColor: '#ffb545' },
  photo: {
    height: 92,
    aspectRatio: CARD_PHOTO_ASPECT_RATIO,
    justifyContent: 'center',
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#2a3242',
  },
  name: { color: '#ffffff', fontSize: 13, textAlign: 'center' },
  loading: { color: '#b8c0cc', fontSize: 15, marginLeft: 4 },
});
