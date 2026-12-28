import { StyleSheet, Text, TouchableOpacity } from 'react-native';

type Props = {
  label: string;
  /** Read aloud instead of the label, when the label alone is unclear. */
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
};

export function Button({
  label,
  accessibilityLabel,
  onPress,
  disabled = false,
  variant = 'primary',
}: Props) {
  const isPrimary = variant === 'primary';
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        isPrimary ? styles.primary : styles.secondary,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, isPrimary ? styles.primaryLabel : styles.secondaryLabel]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffb545',
  },
  primary: { backgroundColor: '#ffb545' },
  secondary: { backgroundColor: 'transparent' },
  disabled: { opacity: 0.35 },
  label: { fontSize: 16, fontWeight: '600' },
  primaryLabel: { color: '#10141c' },
  secondaryLabel: { color: '#ffb545' },
});
