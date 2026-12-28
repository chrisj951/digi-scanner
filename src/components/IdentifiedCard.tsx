import { StyleSheet, Text, View } from 'react-native';

import type { Card } from '../cards/types.ts';

type Props = {
  card: Card | null;
  /** How many cards have been scanned so far. */
  scanCount: number;
};

export function IdentifiedCard({ card, scanCount }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.details} accessibilityLiveRegion="polite">
        {card ? (
          <>
            <Text style={styles.name}>{card.name}</Text>
            <Text style={styles.number}>{card.number}</Text>
          </>
        ) : (
          <Text style={styles.hint}>Point the camera at a card number</Text>
        )}
      </View>
      <View style={styles.counter} accessible accessibilityLabel={`${scanCount} scanned`}>
        <Text style={styles.count}>{scanCount}</Text>
        <Text style={styles.countLabel}>scanned</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  details: { flex: 1 },
  hint: { color: '#b8c0cc', fontSize: 16 },
  name: { color: '#ffffff', fontSize: 22, fontWeight: '600' },
  number: { color: '#ffb545', fontSize: 16, marginTop: 4 },
  counter: { alignItems: 'center' },
  count: { color: '#ffffff', fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  countLabel: { color: '#b8c0cc', fontSize: 13 },
});
