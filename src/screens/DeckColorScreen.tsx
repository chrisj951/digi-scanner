import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';

import { useCollections } from '../collections/CollectionsProvider';
import {
  DECK_COLORS,
  nameDeckColor,
  splitDeckColor,
  type DeckColor,
} from '../collections/deckColors.ts';
import { DeckBox } from '../components/DeckBox';
import { DeckIcon } from '../components/DeckIcon';
import { MissingCollection } from '../components/MissingCollection';

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Lets the color of the box that a deck is in be picked. */
export function DeckColorScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change } = useCollections();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;

  const { scans, deckColor } = collection;
  function pick(color?: DeckColor) {
    change(id, { type: 'deckColorPicked', color });
    router.back();
  }
  return (
    <ScrollView contentContainerStyle={styles.colors}>
      <ColorTile
        name="Automatic"
        label="Automatic, the most used color"
        isSelected={!deckColor}
        onPress={() => pick()}
      >
        <DeckIcon deck={{ scans }} />
      </ColorTile>
      {DECK_COLORS.map((color) => (
        <ColorTile
          key={color}
          name={splitDeckColor(color).map(capitalize).join(' / ')}
          label={capitalize(nameDeckColor(color))}
          isSelected={color === deckColor}
          onPress={() => pick(color)}
        >
          <DeckBox color={color} />
        </ColorTile>
      ))}
    </ScrollView>
  );
}

type TileProps = {
  name: string;
  /** What screen readers say instead of the name. */
  label: string;
  isSelected: boolean;
  onPress: () => void;
  children: ReactNode;
};

function ColorTile({ name, label, isSelected, onPress, children }: TileProps) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      style={[styles.color, isSelected && styles.selected]}
    >
      {children}
      <Text style={styles.name}>{name}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 20 },
  color: {
    width: 96,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#2a3242',
    borderRadius: 8,
  },
  selected: { borderColor: '#ffb545' },
  name: { color: '#ffffff', fontSize: 15, textAlign: 'center' },
});
