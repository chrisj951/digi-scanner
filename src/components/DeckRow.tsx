import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { CardSummary } from './CardSummary';
import type { Point } from './FlyoutMenu';
import { formatCardNumber } from './formatCardNumber.ts';
import { StepButton } from './StepButton';

type Props = {
  card: Card;
  count: number;
  /** Why the card is not allowed like this, or null if it is. */
  problem: string | null;
  canAdd: boolean;
  onOpen: () => void;
  /** Receives where the row was pressed, to open a menu there. */
  onLongPress: (point: Point) => void;
  onAdd: () => void;
  onRemove: () => void;
};

/** All copies of one card with the same art in a deck, in red if that is not allowed. */
export function DeckRow({
  card,
  count,
  problem,
  canAdd,
  onOpen,
  onLongPress,
  onAdd,
  onRemove,
}: Props) {
  const name = toTcgplayerName(card);
  const number = formatCardNumber(card);
  return (
    <View style={[styles.row, problem && styles.wrongRow]}>
      <Text style={[styles.count, problem && styles.wrongText]}>{count}×</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Show ${count} of ${name}, ${number}${problem ? `, ${problem}` : ''}`}
        onPress={onOpen}
        onLongPress={({ nativeEvent }) =>
          onLongPress({ x: nativeEvent.pageX, y: nativeEvent.pageY })
        }
        style={styles.details}
      >
        <CardSummary card={card} number={number} problem={problem} isNarrow />
      </TouchableOpacity>
      <StepButton symbol="−" label={`Remove one ${name}, ${number}`} onPress={onRemove} />
      <StepButton
        symbol="+"
        label={`Add one ${name}, ${number}`}
        onPress={onAdd}
        disabled={!canAdd}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginHorizontal: -8, // Only the red background is wider than the list. Names need the space.
    borderRadius: 8,
  },
  wrongRow: { backgroundColor: '#4a1c20' },
  wrongText: { color: '#ff9a8a' },
  count: {
    minWidth: 24,
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  details: { flex: 1 },
});
