import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { photoIdOf } from '../cards/cardPhoto.ts';
import type { Scan } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { CardRow } from '../components/CardRow';
import { MissingCollection } from '../components/MissingCollection';
import { estimateValue } from '../prices/estimateValue.ts';
import { usePrices } from '../prices/usePrices.ts';

/** Lists the cards that the estimated value of a collection or deck leaves out. */
export function UnpricedCardsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { findShown } = useCollections();
  const prices = usePrices();
  const collection = findShown(id);
  if (!collection) return <MissingCollection />;
  if (!prices) return null;

  const { scans, isDeck } = collection;
  const { unpriced } = estimateValue(prices, scans);
  // Like everywhere else, only decks list copies as one, and stacks have places.
  const rows = isDeck
    ? groupCopies(unpriced).map((copies) => ({ copies, label: `${copies.length}×` }))
    : unpriced.map((scan) => ({ copies: [scan], label: String(scans.indexOf(scan) + 1) }));
  return (
    <FlatList
      data={rows}
      keyExtractor={({ copies }) => String(copies[0].id)}
      contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 20 }]}
      ListHeaderComponent={
        <Text style={styles.text}>
          {rows.length > 0
            ? 'The estimated value leaves these cards out, as the price of their art is not known. If one has the wrong art, tap it to pick another.'
            : 'All cards have a price.'}
        </Text>
      }
      renderItem={({ item: { copies, label } }) => {
        const { card } = copies[0];
        return (
          <CardRow
            card={card}
            label={label}
            spokenLabel={isDeck ? `${copies.length} of` : `card ${label},`}
            onOpen={() =>
              router.push({
                pathname: '/card/[number]',
                params: {
                  number: card.number,
                  collectionId: id,
                  scanIds: copies.map((scan) => scan.id).join(),
                },
              })
            }
          />
        );
      }}
    />
  );
}

/** Puts copies with the same art together. */
function groupCopies(scans: Scan[]): Scan[][] {
  const groups = new Map<string, Scan[]>();
  for (const scan of scans) {
    const photoId = photoIdOf(scan.card);
    groups.set(photoId, [...(groups.get(photoId) ?? []), scan]);
  }
  return [...groups.values()];
}

const styles = StyleSheet.create({
  list: { padding: 20 },
  text: { color: '#b8c0cc', fontSize: 16, lineHeight: 23, marginBottom: 12 },
});
