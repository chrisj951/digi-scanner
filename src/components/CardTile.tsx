import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';

import { CARD_PHOTO_ASPECT_RATIO, photoIdOf } from '../cards/cardPhoto.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import type { Point } from './FlyoutMenu';
import { formatCardNumber } from './formatCardNumber.ts';
import { OwnedBadge } from './OwnedBadge';
import { SelectionMark } from './SelectionMark';
import { TilePhoto } from './TilePhoto';

type Props = {
  card: Card;
  /** Shown below the image, such as the card's place in the stack. */
  caption: string;
  accessibilityLabel: string;
  /** How many tiles are next to each other. */
  columns: number;
  /** Why the card is not allowed like this, or null if it is. */
  problem?: string | null;
  /** More about the card, such as whether it is owned. */
  note?: string;
  /** How many copies are owned, shown on the image. */
  ownedCount?: number;
  /** While cards are selected, whether this one is. Pressing the tile then changes that. */
  isSelected?: boolean;
  onOpen: () => void;
  /** Receives where the tile was pressed, to open a menu there. */
  onLongPress?: (point: Point) => void;
};

/** How many tiles fit next to each other: three on a phone, more on wider screens. */
export function useTileColumns(): number {
  const { width } = useWindowDimensions();
  return Math.max(3, Math.floor(width / 140));
}

/** A card in a grid of images. */
export function CardTile({
  card,
  caption,
  accessibilityLabel,
  columns,
  problem = null,
  note,
  ownedCount = 0,
  isSelected,
  onOpen,
  onLongPress,
}: Props) {
  const isSelecting = isSelected !== undefined;
  return (
    <TouchableOpacity
      accessibilityRole={isSelecting ? 'checkbox' : 'button'}
      accessibilityState={isSelecting ? { checked: isSelected } : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={ownedCount > 0 ? `${ownedCount} owned` : undefined}
      onPress={onOpen}
      onLongPress={
        onLongPress &&
        (({ nativeEvent }) => onLongPress({ x: nativeEvent.pageX, y: nativeEvent.pageY }))
      }
      style={[styles.tile, { width: `${100 / columns}%` }]}
    >
      <View style={[styles.card, problem && styles.wrongCard, isSelected && styles.selectedCard]}>
        {/* The image covers this, unless it is still loading or there is none. */}
        <Text style={styles.name} numberOfLines={4}>
          {toTcgplayerName(card)}
        </Text>
        <Text style={styles.number}>{formatCardNumber(card)}</Text>
        <TilePhoto key={photoIdOf(card)} photoId={photoIdOf(card)} />
      </View>
      <OwnedBadge count={ownedCount} style={styles.badge} />
      {isSelecting && <SelectionMark isSelected={isSelected} style={styles.mark} />}
      <Text style={[styles.caption, problem && styles.wrongText]}>{caption}</Text>
      {problem && <Text style={[styles.problem, styles.wrongText]}>{problem}</Text>}
      {!!note && <Text style={styles.note}>{note}</Text>}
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
  badge: { top: 0, right: 0 },
  mark: { position: 'absolute', top: 8, right: 8 },
  selectedCard: { borderWidth: 3, borderColor: '#ffb545' },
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
  note: { color: '#8ec5ff', fontSize: 13, textAlign: 'center' },
});
