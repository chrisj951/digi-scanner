import { StyleSheet, View, type ColorValue } from 'react-native';

type Props = { shape: 'card' | 'stack' | 'deck'; color: ColorValue };

/** A single card, the edges of a stack of them, or a deck box with its lid. */
export function TabIcon({ shape, color }: Props) {
  if (shape === 'card') return <View style={[styles.card, { borderColor: color }]} />;
  if (shape === 'deck') {
    return (
      <View style={[styles.card, { borderColor: color }]}>
        <View style={[styles.lid, { backgroundColor: color }]} />
      </View>
    );
  }
  return (
    <View style={styles.stack}>
      {[0, 1, 2].map((layer) => (
        <View key={layer} style={[styles.layer, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 16, height: 22, borderWidth: 2, borderRadius: 3 },
  lid: { height: 2, marginTop: 5 },
  stack: { gap: 4 },
  layer: { width: 22, height: 4, borderRadius: 2 },
});
