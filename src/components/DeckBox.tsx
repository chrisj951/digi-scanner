import { StyleSheet, View } from 'react-native';

import {
  BOX_COLORS,
  nameDeckColor,
  splitDeckColor,
  type DeckColor,
} from '../collections/deckColors.ts';

/** A closed deck box. With two colors, the lid has the first one. */
export function DeckBox({ color }: { color: DeckColor }) {
  const [first, second = first] = splitDeckColor(color);
  const fill = (part: typeof first) => [
    { backgroundColor: BOX_COLORS[part] },
    // Black would not stand out from the background.
    part === 'black' && styles.lightEdge,
  ];
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Deck, ${nameDeckColor(color)} box`}
      style={styles.box}
    >
      <View style={[styles.body, fill(second)]} />
      <View style={[styles.lid, fill(first)]} />
      <View style={[styles.clasp, fill(first)]} />
    </View>
  );
}

const BACKGROUND = '#10141c';

const styles = StyleSheet.create({
  box: { width: 20, height: 26, alignItems: 'center' },
  body: {
    position: 'absolute',
    top: 10,
    width: 18,
    height: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  lid: {
    width: 20,
    height: 9,
    borderWidth: 1,
    borderColor: 'transparent',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  // Hangs from the lid over the body.
  clasp: {
    position: 'absolute',
    top: 7,
    width: 8,
    height: 9,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: BACKGROUND,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  lightEdge: { borderColor: '#b8c0cc' },
});
