import { StyleSheet, Text, TouchableOpacity } from 'react-native';

type Props = {
  label: string;
  /** Read aloud instead of the label, when the label alone is unclear. */
  accessibilityLabel?: string;
  onPress: () => void;
};

/** A text button for the bar at the top of a screen. */
export function HeaderButton({ label, accessibilityLabel, onPress }: Props) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={styles.button}
    >
      <Text style={styles.label}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  label: { color: '#ffb545', fontSize: 16, fontWeight: '600' },
});
