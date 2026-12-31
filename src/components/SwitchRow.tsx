import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { isWindowsApp } from '../platform/isWindowsApp.ts';

type Props = {
  label: string;
  /** Smaller text below the label. */
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

/** A choice that is on or off, with what it means. Pressing anywhere in the row changes it. */
export function SwitchRow({ label, description, value, onChange }: Props) {
  return (
    <View style={styles.row}>
      {/* Behind the switch and not around it, as a click on the switch would count twice on Windows.
          Screen readers and keyboards use the switch. */}
      <Pressable
        testID="switch-row"
        accessible={false}
        focusable={false}
        onPress={() => onChange(!value)}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: '#ffb545' }}
        thumbColor="#ffffff"
        {...(isWindowsApp && WINDOWS_SWITCH)}
      />
    </View>
  );
}

/** Without these, the switch is hard to see there. */
const WINDOWS_SWITCH = {
  trackColor: { true: '#ffb545', false: '#4a5468' },
  activeThumbColor: '#ffffff',
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  texts: { flex: 1, gap: 2, pointerEvents: 'none' },
  label: { color: '#ffffff', fontSize: 16 },
  description: { color: '#b8c0cc', fontSize: 15 },
});
