import { StyleSheet, Text, View } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { CardThumbnail } from './CardThumbnail';

type Props = {
  card: Card;
  /** The card's number, with its art if that matters in this list. */
  number: string;
  /** Cuts off names that need more lines. Without it, they get as many as they need. */
  nameLines?: number;
  /** Makes the name smaller, so that one like BlackWarGreymon fits on a line next to buttons. */
  isNarrow?: boolean;
  /** Why the card is not allowed like this, or null if it is. */
  problem?: string | null;
  /** More about the card, such as whether it is owned. */
  note?: string;
  /** How many copies are owned, shown on the image. */
  ownedCount?: number;
};

/** What every list shows of a card: a small image, its name and its number. */
export function CardSummary({
  card,
  number,
  nameLines,
  isNarrow,
  problem = null,
  note,
  ownedCount,
}: Props) {
  return (
    <View style={styles.summary}>
      <CardThumbnail card={card} ownedCount={ownedCount} />
      <View style={styles.text}>
        <Text
          style={[styles.name, isNarrow && styles.narrowName, problem && styles.wrongText]}
          numberOfLines={nameLines}
        >
          {toTcgplayerName(card)}
        </Text>
        <Text style={[styles.number, problem && styles.wrongText]}>{number}</Text>
        {problem && <Text style={[styles.problem, styles.wrongText]}>{problem}</Text>}
        {!!note && <Text style={styles.note}>{note}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { flex: 1 },
  name: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  narrowName: { fontSize: 16 },
  number: { color: '#ffb545', fontSize: 15, marginTop: 2 },
  problem: { fontSize: 15, marginTop: 2 },
  note: { color: '#8ec5ff', fontSize: 15, marginTop: 2 },
  wrongText: { color: '#ff9a8a' },
});
