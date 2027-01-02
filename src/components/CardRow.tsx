import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { CardSummary } from './CardSummary';
import { formatCardNumber } from './formatCardNumber.ts';

type Props = {
  card: Card;
  /** In front of the card, such as its number of copies. */
  label: string;
  /** The same to read aloud, such as "2 of". */
  spokenLabel: string;
  note?: string;
  /** What all copies in the row cost together. */
  price?: string;
  onOpen: () => void;
};

/** A card in a list that can only be looked at. */
export function CardRow({ card, label, spokenLabel, note, price, onOpen }: Props) {
  const number = formatCardNumber(card);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Show ${spokenLabel} ${toTcgplayerName(card)}, ${[number, price, note].filter(Boolean).join(', ')}`}
      onPress={onOpen}
      style={styles.row}
    >
      <Text style={styles.label}>{label}</Text>
      <View style={styles.summary}>
        <CardSummary card={card} number={number} note={note} />
      </View>
      {price && <Text style={styles.price}>{price}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  label: {
    minWidth: 36,
    textAlign: 'right',
    color: '#b8c0cc',
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  summary: { flex: 1 }, // Long notes wrap.
  price: { color: '#ffffff', fontSize: 16, fontVariant: ['tabular-nums'] },
});
