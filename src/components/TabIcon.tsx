import { StyleSheet, View, type ColorValue } from 'react-native';

type Props = { shape: 'card' | 'stack'; color: ColorValue };

/** A single card, or the edges of a stack of them. */
export function TabIcon({ shape, color }: Props) {
  if (shape === 'card') return <View style={[styles.card, { borderColor: color }]} />;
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
  stack: { gap: 4 },
  layer: { width: 22, height: 4, borderRadius: 2 },
});
