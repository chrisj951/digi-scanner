import { StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';

type Props = {
  message: string;
  action?: { label: string; onPress: () => void };
};

/** A message with an optional button to resolve it. */
export function Notice({ message, action }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.message}>{message}</Text>
      {action && <Button {...action} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'flex-start', gap: 12 },
  message: { color: '#ffffff', fontSize: 16 },
});
