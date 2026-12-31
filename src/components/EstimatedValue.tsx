import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { Collection } from '../collections/collection.ts';
import { estimateValue } from '../prices/estimateValue.ts';
import { usePrices } from '../prices/usePrices.ts';
import { formatCards } from './formatCount.ts';
import { formatPrice } from './formatPrice.ts';

type Props = {
  collection: Collection;
  /** Shows which cards have no price. */
  onShowUnpriced: () => void;
};

/** What a collection or deck is worth. Shows nothing if no price of its cards is known. */
export function EstimatedValue({ collection: { scans }, onShowUnpriced }: Props) {
  const prices = usePrices();
  if (!prices) return null;
  const { value, unpriced } = estimateValue(prices, scans);
  if (unpriced.length === scans.length) return null;
  return (
    <View>
      <Text style={styles.text}>Estimated value: {formatPrice(value)}</Text>
      {unpriced.length > 0 && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onShowUnpriced}
          style={styles.unpriced}
        >
          <Text style={styles.link}>Without a price for {formatCards(unpriced.length)} ›</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { color: '#b8c0cc', fontSize: 16 },
  // Tall enough to tap, and only as wide as its text.
  unpriced: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: '#ffb545', fontSize: 16 },
});
