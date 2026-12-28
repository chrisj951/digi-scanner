import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { Card } from '../cards/types.ts';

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
          {card.name}
        </Text>
        <Text style={styles.number}>{card.number}</Text>
      </View>
      <StepButton
        symbol="−"
        label={`Remove one ${card.name}`}
        onPress={onRemove}
        disabled={count === 0}
      />
      <Text style={styles.count} accessibilityLabel={`${count} of ${card.name}`}>
        {count}
      </Text>
      <StepButton symbol="+" label={`Add one ${card.name}`} onPress={onAdd} />
    </View>
  );
}

type StepButtonProps = { symbol: string; label: string; onPress: () => void; disabled?: boolean };

function StepButton({ symbol, label, onPress, disabled = false }: StepButtonProps) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[styles.step, disabled && styles.disabled]}
    >
      <Text style={styles.symbol}>{symbol}</Text>
    </TouchableOpacity>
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
  step: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: '#2a3242',
  },
  disabled: { opacity: 0.35 },
  symbol: { color: '#ffffff', fontSize: 26, lineHeight: 30 },
});
