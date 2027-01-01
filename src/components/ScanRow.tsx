import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { CardSummary } from './CardSummary';
import type { Point } from './FlyoutMenu';
import { formatCardNumber } from './formatCardNumber.ts';

type Props = {
  /** The card's place in the stack, where 1 was scanned first. */
  position: number;
  card: Card;
  /** More about the card, such as which deck it is in. */
  note?: string;
  onOpen: () => void;
  /** Receives where the row was pressed, to open a menu there. */
  onLongPress?: (point: Point) => void;
  onRemove?: () => void;
};

export function ScanRow({ position, card, note, onOpen, onLongPress, onRemove }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.position}>{position}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Show card ${position}, ${toTcgplayerName(card)}, ${formatCardNumber(card)}${note ? `, ${note}` : ''}`}
        onPress={onOpen}
        onLongPress={
          onLongPress &&
          (({ nativeEvent }) => onLongPress({ x: nativeEvent.pageX, y: nativeEvent.pageY }))
        }
        style={styles.details}
      >
        <CardSummary card={card} number={formatCardNumber(card)} note={note} />
      </TouchableOpacity>
      {onRemove && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Remove card ${position}, ${toTcgplayerName(card)}`}
          onPress={onRemove}
          style={styles.remove}
        >
          <Text style={styles.symbol}>×</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  position: {
    minWidth: 36,
    textAlign: 'right',
    color: '#b8c0cc',
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  details: { flex: 1 },
  remove: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  symbol: { color: '#b8c0cc', fontSize: 28, lineHeight: 32 },
});
