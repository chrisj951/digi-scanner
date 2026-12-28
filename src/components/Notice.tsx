import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  message: string;
  action?: { label: string; onPress: () => void };
};

/** A message with an optional button to resolve it. */
export function Notice({ message, action }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.message}>{message}</Text>
      {action && (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.button}>
          <Text style={styles.buttonLabel}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'flex-start', gap: 12 },
  message: { color: '#ffffff', fontSize: 16 },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: '#ffb545',
  },
  buttonLabel: { color: '#10141c', fontSize: 16, fontWeight: '600' },
});
