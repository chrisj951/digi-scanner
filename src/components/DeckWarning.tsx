import { StyleSheet, Text } from 'react-native';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import type { Collection } from '../collections/collection.ts';
import { findBrokenRule } from '../collections/deck.ts';

type Props = {
  collection: Collection;
  catalog: CardCatalog;
  card: Card;
  /** How many copies are about to be added. */
  added?: number;
};

/** Says which rule a card breaks in a deck, if any. It can be added anyway. */
export function DeckWarning({ collection, catalog, card, added = 0 }: Props) {
  if (!collection.isDeck) return null;
  const reason = findBrokenRule(
    collection,
    card,
    (cardNumber) => catalog.findDetails(cardNumber),
    added,
  );
  if (!reason) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={styles.text}>
      Breaks the deck rules: {reason}
    </Text>
  );
}

const styles = StyleSheet.create({ text: { color: '#ff9a8a', fontSize: 16 } });
