import { StyleSheet, Text } from 'react-native';

import type { Collection } from '../collections/collection.ts';
import { estimateValue } from '../prices/estimateValue.ts';
import { usePrices } from '../prices/usePrices.ts';
import { formatCards } from './formatCount.ts';
import { formatPrice } from './formatPrice.ts';

/** What a collection or deck is worth. Shows nothing if no price of its cards is known. */
export function EstimatedValue({ collection: { scans } }: { collection: Collection }) {
  const prices = usePrices();
  if (!prices) return null;
  const { value, unpricedCount } = estimateValue(
    prices,
    scans.map(({ card }) => card),
  );
  if (unpricedCount === scans.length) return null;
  return (
    <Text style={styles.text}>
      Estimated value: {formatPrice(value)}
      {unpricedCount > 0 && `, without a price for ${formatCards(unpricedCount)}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { color: '#b8c0cc', fontSize: 16 },
});
