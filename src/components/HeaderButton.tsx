import { StyleSheet, Text, TouchableOpacity } from 'react-native';

import { isWindowsApp } from '../platform/isWindowsApp.ts';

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
      style={[styles.button, isWindowsApp && styles.windows]}
    >
      <Text style={styles.label}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  // Phones already leave room at the edge.
  windows: { marginRight: 12 },
  label: { color: '#ffb545', fontSize: 16, fontWeight: '600' },
});
