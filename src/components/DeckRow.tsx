import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { Card } from '../cards/types.ts';
import { StepButton } from './StepButton';

type Props = {
  card: Card;
  count: number;
  /** Why the card is not allowed like this, or null if it is. */
  problem: string | null;
  canAdd: boolean;
  onOpen: () => void;
  onAdd: () => void;
  onRemove: () => void;
};

/** All copies of one card in a deck, in red if that is not allowed. */
export function DeckRow({ card, count, problem, canAdd, onOpen, onAdd, onRemove }: Props) {
  const { name, number } = card;
  return (
    <View style={[styles.row, problem && styles.wrongRow]}>
      <Text style={[styles.count, problem && styles.wrongText]}>{count}×</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Show ${count} of ${name}, ${number}${problem ? `, ${problem}` : ''}`}
        onPress={onOpen}
        style={styles.details}
      >
        <Text style={[styles.name, problem && styles.wrongText]}>{name}</Text>
        <Text style={[styles.number, problem && styles.wrongText]}>{number}</Text>
        {problem && <Text style={[styles.problem, styles.wrongText]}>{problem}</Text>}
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
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  wrongRow: { backgroundColor: '#4a1c20' },
  wrongText: { color: '#ff9a8a' },
  count: {
    minWidth: 36,
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  details: { flex: 1 },
  name: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  number: { color: '#ffb545', fontSize: 15, marginTop: 2 },
  problem: { fontSize: 15, marginTop: 2 },
});
