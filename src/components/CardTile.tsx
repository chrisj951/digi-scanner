import { Image, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';

import { CARD_PHOTO_ASPECT_RATIO, cardPhotoUrl } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';

type Props = {
  card: Card;
  /** Shown below the picture, such as the card's place in the stack. */
  caption: string;
  accessibilityLabel: string;
  /** How many tiles are next to each other. */
  columns: number;
  /** Why the card is not allowed like this, or null if it is. */
  problem?: string | null;
  onOpen: () => void;
};

/** How many tiles fit next to each other: three on a phone, more on wider screens. */
export function useTileColumns(): number {
  const { width } = useWindowDimensions();
  return Math.max(3, Math.floor(width / 140));
}

/** A card in a grid of pictures. */
export function CardTile({
  card,
  caption,
  accessibilityLabel,
  columns,
  problem = null,
  onOpen,
}: Props) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onOpen}
      style={[styles.tile, { width: `${100 / columns}%` }]}
    >
      <View style={[styles.card, problem && styles.wrongCard]}>
        {/* The picture covers this, unless it is still loading or there is none. */}
        <Text style={styles.name} numberOfLines={4}>
          {card.name}
        </Text>
        <Text style={styles.number}>{card.number}</Text>
        <Image
          source={{ uri: cardPhotoUrl(card.number) }}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
        />
      </View>
      <Text style={[styles.caption, problem && styles.wrongText]}>{caption}</Text>
      {problem && <Text style={[styles.problem, styles.wrongText]}>{problem}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  tile: { padding: 4 },
  card: {
    aspectRatio: CARD_PHOTO_ASPECT_RATIO,
    justifyContent: 'center',
    padding: 6,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#2a3242',
  },
  wrongCard: { borderWidth: 3, borderColor: '#ff9a8a' },
  wrongText: { color: '#ff9a8a' },
  name: { color: '#ffffff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  number: { color: '#ffb545', fontSize: 13, marginTop: 2, textAlign: 'center' },
  caption: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    marginTop: 2,
  },
  problem: { fontSize: 13, textAlign: 'center' },
});
