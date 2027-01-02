import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { photoIdOf } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import type { Scan } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { readDeck } from '../collections/deck.ts';
import { findUnowned } from '../collections/ownership.ts';
import { tcgplayerCartUrl, writeCartLine } from '../collections/tcgplayerCart.ts';
import { ActionBar } from '../components/ActionBar';
import { Button } from '../components/Button';
import { CardRow } from '../components/CardRow';
import { formatCards } from '../components/formatCount.ts';
import { formatPrice } from '../components/formatPrice.ts';
import { MissingCollection } from '../components/MissingCollection';
import { openWebsite } from '../components/openWebsite.ts';
import { assumePrice } from '../prices/assumePrice.ts';
import { estimateValue } from '../prices/estimateValue.ts';
import type { Prices } from '../prices/types.ts';
import { usePrices } from '../prices/usePrices.ts';

/** Lists the cards of a deck that are not owned, to buy them on TCGplayer. */
export function UnownedCardsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, findShown } = useCollections();
  const catalogState = useCardCatalog();
  const prices = usePrices();
  const deck = findShown(id);
  if (!deck) return <MissingCollection />;

  const scans = findUnowned(collections, deck);
  // Without the card list, they are only sorted by their number.
  const { entries } = readDeck({ scans }, (cardNumber) =>
    catalogState.status === 'ready' ? catalogState.catalog.findDetails(cardNumber) : undefined,
  );
  const rows = entries.map((entry) => ({ ...entry, cartLine: writeCartLine(entry) }));
  const cartLines = rows.flatMap(({ cartLine }) => cartLine ?? []);
  return (
    <View style={styles.screen}>
      <FlatList
        data={rows}
        keyExtractor={({ card }) => photoIdOf(card)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.text}>
              {scans.length > 0
                ? `${formatCards(scans.length)} in this deck that you do not own.`
                : 'You own all cards in this deck.'}
            </Text>
            {prices && scans.length > 0 && <Total prices={prices} scans={scans} />}
          </View>
        }
        renderItem={({ item: { card, count, scanIds, cartLine } }) => (
          <CardRow
            card={card}
            label={`${count}×`}
            spokenLabel={`${count} of`}
            note={cartLine ? undefined : 'Not added to the cart, as its TCGplayer page is unknown'}
            price={prices ? formatCopies(prices, card, count) : undefined}
            onOpen={() =>
              router.push({
                pathname: '/card/[number]',
                params: { number: card.number, collectionId: id, scanIds: scanIds.join() },
              })
            }
          />
        )}
      />
      {cartLines.length > 0 && (
        <ActionBar>
          <View style={styles.cart}>
            <Button
              label="Add to TCGplayer cart"
              onPress={() => void openWebsite('TCGplayer', tcgplayerCartUrl(cartLines))}
            />
          </View>
        </ActionBar>
      )}
    </View>
  );
}

function formatCopies(prices: Prices, card: Card, count: number): string {
  const price = assumePrice(prices, card);
  return price === undefined ? 'No price' : formatPrice(price * count);
}

function Total({ prices, scans }: { prices: Prices; scans: Scan[] }) {
  const { value, unpriced } = estimateValue(prices, scans);
  return (
    <>
      <Text style={styles.total}>Estimated total: {formatPrice(value)}</Text>
      {unpriced.length > 0 && (
        <Text style={styles.text}>
          Not included, without a price: {formatCards(unpriced.length)}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: 20 },
  text: { color: '#b8c0cc', fontSize: 16, lineHeight: 23 },
  header: { gap: 4, marginBottom: 12 },
  total: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  cart: { flex: 1 },
});
