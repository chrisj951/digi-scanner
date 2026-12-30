import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { Card } from '../cards/types.ts';

import { formatCardNumber } from './formatCardNumber.ts';

type Props = {
  /** The card's place in the stack, where 1 was scanned first. */
  position: number;
  card: Card;
  onOpen: () => void;
  onRemove: () => void;
};

export function ScanRow({ position, card, onOpen, onRemove }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.position}>{position}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Show card ${position}, ${card.name}, ${formatCardNumber(card)}`}
        onPress={onOpen}
        style={styles.details}
      >
        <Text style={styles.name}>{card.name}</Text>
        <Text style={styles.number}>{formatCardNumber(card)}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Remove card ${position}, ${card.name}`}
        onPress={onRemove}
        style={styles.remove}
      >
        <Text style={styles.symbol}>×</Text>
      </TouchableOpacity>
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
  name: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  number: { color: '#ffb545', fontSize: 15, marginTop: 2 },
  remove: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  symbol: { color: '#b8c0cc', fontSize: 28, lineHeight: 32 },
});
