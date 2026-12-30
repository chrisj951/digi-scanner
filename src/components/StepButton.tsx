import { StyleSheet, Text, TouchableOpacity } from 'react-native';

type Props = {
  symbol: '+' | '−' | '‹' | '›';
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

/** A round button that changes a count by one, or goes one image back or forth. */
export function StepButton({ symbol, label, onPress, disabled = false }: Props) {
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
