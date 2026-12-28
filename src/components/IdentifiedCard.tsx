import { StyleSheet, Text, View } from 'react-native';

import type { Card } from '../cards/types.ts';

export function IdentifiedCard({ card }: { card: Card | null }) {
  if (!card) return <Text style={styles.hint}>Point the camera at a card number</Text>;
  return (
    <View accessibilityLiveRegion="polite">
      <Text style={styles.name}>{card.name}</Text>
      <Text style={styles.number}>{card.number}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { color: '#b8c0cc', fontSize: 16 },
  name: { color: '#ffffff', fontSize: 22, fontWeight: '600' },
  number: { color: '#ffb545', fontSize: 16, marginTop: 4 },
});
