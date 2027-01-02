import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { photoIdOf } from '../cards/cardPhoto.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import type { Scan } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { Button } from '../components/Button';
import { CardPage } from '../components/CardPage';
import { listFills } from '../components/listFills.ts';
import { Notice } from '../components/Notice';
import { useArtExchange } from '../components/useArtExchange';

type Params = {
  number: string;
  /** Where the card was opened from, if it was a collection or deck. */
  collectionId?: string;
  /** Which copies were opened there, separated by commas. They had the same art then. */
  scanIds?: string;
};

/**
 * Shows an image of one card and everything the card list knows about it. If it was opened from a
 * collection or deck, it can be swapped to another art there. A deck asks where the cards go. In a deck that misses it, a card can
 * be put there from a collection or another deck, or as a new one.
 */
export function CardDetailsScreen() {
  const insets = useSafeAreaInsets();
  const { number, collectionId, scanIds = '' } = useLocalSearchParams<Params>();
  const { collections, fill } = useCollections();
  const { pickArt, picker } = useArtExchange();
  const collection = collections.find(({ id }) => id === collectionId);
  const openedIds = scanIds.split(',').map(Number);
  const opened = (collection?.scans ?? []).filter(({ id }) => openedIds.includes(id));
  const shown = opened[0]?.card ?? { number };
  // Copies that were swapped on their own are left out from then on.
  const scans = opened.filter(({ card }) => photoIdOf(card) === photoIdOf(shown));
  const catalogState = useCardCatalog();

  const swapTo = (label: string, swapped: Scan[]) => ({
    label,
    onSwap: (art: number) =>
      pickArt(
        collection!,
        swapped.map(({ id }) => id),
        art,
      ),
  });
  let swaps: ReturnType<typeof swapTo>[] = [];
  if (collection?.isDeck && scans.length > 0) {
    // Both are there for a single copy too, so that they don't merge once the others are swapped.
    swaps = [
      swapTo(`Use this art for all copies (${scans.length})`, scans),
      // The last one, so that the others stay on screen.
      swapTo('Use this art for 1 copy', scans.slice(-1)),
    ];
  } else if (scans.length > 0) {
    swaps = [swapTo('Use this art', scans)];
  }

  const fills = collection?.isDeck
    ? listFills(
        collections,
        collection,
        scans.map(({ id }) => id),
        fill,
      )
    : [];

  function renderContent() {
    if (catalogState.status === 'loading') return <Notice message="Loading card list…" />;
    if (catalogState.status === 'error') {
      return (
        <Notice
          message="Could not download the card list. Check your connection."
          action={{ label: 'Try again', onPress: catalogState.retry }}
        />
      );
    }
    return (
      <CardPage catalog={catalogState.catalog} card={shown} swaps={swaps}>
        {fills.length > 0 && (
          <View style={styles.fills}>
            {fills.map(({ label, onPress }) => (
              <Button key={label} label={label} onPress={onPress} />
            ))}
          </View>
        )}
      </CardPage>
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.screen, { paddingBottom: insets.bottom + 20 }]}>
      {renderContent()}
      {picker}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20 },
  fills: { marginTop: 24, gap: 12 },
});
