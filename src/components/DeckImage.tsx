import type { ComponentRef, Ref } from 'react';
import { PixelRatio, StyleSheet, Text, View } from 'react-native';

import { CARD_PHOTO_ASPECT_RATIO, photoIdOf } from '../cards/cardPhoto.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { toImageRows } from '../collections/imageRows.ts';
import { formatCardNumber } from './formatCardNumber.ts';
import { TilePhoto } from './TilePhoto';

/** 960 pixels, so that images are equally large on every phone. */
export const DECK_IMAGE_WIDTH = 960 / PixelRatio.get();
const PADDING = DECK_IMAGE_WIDTH / 32;

type Props = {
  ref: Ref<ComponentRef<typeof View>>;
  title: string;
  detail: string;
  entries: { card: Card; count: number }[];
  /** Called for each image once it is shown, or it is clear that there is none. */
  onSettled: (photoId: string) => void;
};

/** One long picture of a deck or collection to export: each card once per art, with its count. */
export function DeckImage({ ref, title, detail, entries, onSettled }: Props) {
  const { rows, columns } = toImageRows(entries);
  const tileWidth = (DECK_IMAGE_WIDTH - 2 * PADDING) / columns;
  const styles = createTileStyles(tileWidth);
  return (
    // Without collapsable, Android may leave out this view, and then it can't be captured.
    <View ref={ref} collapsable={false} style={imageStyles.image}>
      <Text allowFontScaling={false} style={imageStyles.title}>
        {title}
      </Text>
      <Text allowFontScaling={false} style={imageStyles.detail}>
        {detail}
      </Text>
      {rows.map((row) => (
        <View key={photoIdOf(row[0].card)} style={imageStyles.row}>
          {row.map(({ card, count }) => (
            <View
              key={photoIdOf(card)}
              accessible
              accessibilityLabel={`${count} of ${toTcgplayerName(card)}, ${formatCardNumber(card)}`}
              style={styles.tile}
            >
              <View style={styles.card}>
                {/* The image covers this, unless there is none. */}
                <Text allowFontScaling={false} numberOfLines={4} style={styles.name}>
                  {toTcgplayerName(card)}
                </Text>
                <Text allowFontScaling={false} style={styles.number}>
                  {formatCardNumber(card)}
                </Text>
                <TilePhoto photoId={photoIdOf(card)} onSettled={() => onSettled(photoIdOf(card))} />
              </View>
              <Text allowFontScaling={false} style={styles.count}>
                {count}×
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const imageStyles = StyleSheet.create({
  image: { width: DECK_IMAGE_WIDTH, padding: PADDING, backgroundColor: '#10141c' },
  title: { color: '#ffffff', fontSize: DECK_IMAGE_WIDTH * 0.07, fontWeight: '700' },
  detail: { color: '#b8c0cc', fontSize: DECK_IMAGE_WIDTH * 0.045, marginBottom: PADDING },
  row: { flexDirection: 'row' },
});

const createTileStyles = (width: number) =>
  StyleSheet.create({
    tile: { width, padding: width * 0.03 },
    card: {
      aspectRatio: CARD_PHOTO_ASPECT_RATIO,
      justifyContent: 'center',
      padding: width * 0.05,
      borderRadius: width * 0.05,
      overflow: 'hidden',
      backgroundColor: '#2a3242',
    },
    name: { color: '#ffffff', fontSize: width * 0.12, fontWeight: '600', textAlign: 'center' },
    number: { color: '#ffb545', fontSize: width * 0.11, textAlign: 'center' },
    count: { color: '#ffffff', fontSize: width * 0.13, fontWeight: '700', textAlign: 'center' },
  });
