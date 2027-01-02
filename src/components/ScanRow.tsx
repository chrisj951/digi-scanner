import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { CardSummary } from './CardSummary';
import type { Point } from './FlyoutMenu';
import { formatCardNumber } from './formatCardNumber.ts';
import { SelectionMark } from './SelectionMark';

type Props = {
  /** The card's place in the stack, where 1 was scanned first. */
  position: number;
  card: Card;
  /** More about the card, such as which deck it is in. */
  note?: string;
  /** While cards are selected, whether this one is. Pressing the row then changes that. */
  isSelected?: boolean;
  onOpen: () => void;
  /** Receives where the row was pressed, to open a menu there. */
  onLongPress?: (point: Point) => void;
  onRemove?: () => void;
};

export function ScanRow({
  position,
  card,
  note,
  isSelected,
  onOpen,
  onLongPress,
  onRemove,
}: Props) {
  const isSelecting = isSelected !== undefined;
  return (
    <View style={styles.row}>
      <Text style={styles.position}>{position}</Text>
      <TouchableOpacity
        accessibilityRole={isSelecting ? 'checkbox' : 'button'}
        accessibilityState={isSelecting ? { checked: isSelected } : undefined}
        accessibilityLabel={`${isSelecting ? 'Select' : 'Show'} card ${position}, ${toTcgplayerName(card)}, ${formatCardNumber(card)}${note ? `, ${note}` : ''}`}
        onPress={onOpen}
        onLongPress={
          onLongPress &&
          (({ nativeEvent }) => onLongPress({ x: nativeEvent.pageX, y: nativeEvent.pageY }))
        }
        style={styles.details}
      >
        <View style={styles.summary}>
          <CardSummary card={card} number={formatCardNumber(card)} note={note} />
        </View>
        {isSelecting && <SelectionMark isSelected={isSelected} />}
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
  details: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  summary: { flex: 1 },
  remove: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  symbol: { color: '#b8c0cc', fontSize: 28, lineHeight: 32 },
});
