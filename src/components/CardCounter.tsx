import { StyleSheet, Text, View } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { formatCardNumber } from './formatCardNumber.ts';
import { StepButton } from './StepButton';

type Props = {
  card: Card;
  count: number;
  onAdd: () => void;
  onRemove: () => void;
};

/** A card with how many copies there are, and buttons to change that. */
export function CardCounter({ card, count, onAdd, onRemove }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.details} accessibilityLiveRegion="polite">
        <Text style={styles.name} numberOfLines={2}>
          {toTcgplayerName(card)}
        </Text>
        <Text style={styles.number}>{formatCardNumber(card)}</Text>
      </View>
      <StepButton
        symbol="−"
        label={`Remove one ${toTcgplayerName(card)}`}
        onPress={onRemove}
        disabled={count === 0}
      />
      <Text style={styles.count} accessibilityLabel={`${count} of ${toTcgplayerName(card)}`}>
        {count}
      </Text>
      <StepButton symbol="+" label={`Add one ${toTcgplayerName(card)}`} onPress={onAdd} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  details: { flex: 1 },
  name: { color: '#ffffff', fontSize: 20, fontWeight: '600' },
  number: { color: '#ffb545', fontSize: 16, marginTop: 4 },
  count: {
    minWidth: 36,
    textAlign: 'center',
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
