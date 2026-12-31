import { StyleSheet, Text } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Refusal } from '../collections/deck.ts';

/** Says why a card was not added to a deck, if that just happened. */
export function RefusalMessage({ refusal }: { refusal: Refusal | null }) {
  if (!refusal) return null;
  const { card, reason } = refusal;
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.text}>
      {toTcgplayerName(card)} ({card.number}) was not added. {reason}.
    </Text>
  );
}

const styles = StyleSheet.create({ text: { color: '#ff9a8a', fontSize: 16 } });
