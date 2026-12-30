import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { readDeck } from '../collections/deck.ts';
import { shareImage } from '../collections/shareImage.ts';
import { ActionBar } from '../components/ActionBar';
import { Button } from '../components/Button';
import { DECK_IMAGE_WIDTH, DeckImage } from '../components/DeckImage';
import { formatSize } from '../components/formatCount.ts';
import { MissingCollection } from '../components/MissingCollection';
import { Notice } from '../components/Notice';
import { isWindowsApp } from '../platform/isWindowsApp.ts';

/** Makes an image of a collection or deck, which looks like the images of a deck. */
export function ExportImageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections } = useCollections();
  const catalogState = useCardCatalog();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;
  if (catalogState.status === 'ready') {
    return <ImagePreview collection={collection} catalog={catalogState.catalog} />;
  }
  return (
    <View style={styles.content}>
      {catalogState.status === 'loading' ? (
        <Notice message="Loading card list…" />
      ) : (
        <Notice
          message="Could not download the card list. Check your connection."
          action={{ label: 'Try again', onPress: catalogState.retry }}
        />
      )}
    </View>
  );
}

/** Shows the image, and shares it once the images of all cards are there. */
function ImagePreview({ collection, catalog }: { collection: Collection; catalog: CardCatalog }) {
  const { entries } = useMemo(
    () => readDeck(collection, (number) => catalog.findDetails(number)),
    [collection, catalog],
  );
  const image = useRef<ComponentRef<typeof View>>(null);
  const window = useWindowDimensions();
  const [height, setHeight] = useState(0);
  const [settled, setSettled] = useState<ReadonlySet<string>>(new Set());
  const [isSharing, setIsSharing] = useState(false);
  const [failed, setFailed] = useState(false);
  const isLoading = settled.size < entries.length;
  // Scaled, so that it fits the width of the screen.
  const width = window.width - 2 * PADDING;
  const scale = width / DECK_IMAGE_WIDTH;

  async function share() {
    setIsSharing(true);
    setFailed(false);
    try {
      await shareImage(image);
    } catch (error) {
      console.warn('Could not share the image', error);
      setFailed(true);
    }
    setIsSharing(false);
  }

  if (entries.length === 0) {
    return (
      <View style={styles.content}>
        <Notice message="There are no cards to show." />
      </View>
    );
  }
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ width, height: height * scale }}>
          <View
            accessibilityLabel="Preview"
            onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
            style={[styles.preview, { transform: [{ scale }] }]}
          >
            <DeckImage
              ref={image}
              title={collection.name}
              detail={formatSize(collection)}
              entries={entries}
              onSettled={(photoId) => setSettled((current) => new Set(current).add(photoId))}
            />
          </View>
        </View>
      </ScrollView>
      {failed && <Text style={styles.error}>Could not {SHARE.toLowerCase()} the image.</Text>}
      <ActionBar>
        <Button
          label={isLoading ? 'Loading images…' : `${SHARE} image`}
          onPress={() => void share()}
          disabled={isLoading || isSharing}
        />
      </ActionBar>
    </View>
  );
}

const PADDING = 20;
const SHARE = isWindowsApp ? 'Save' : 'Share';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: PADDING },
  preview: { position: 'absolute', top: 0, left: 0, transformOrigin: 'top left' },
  error: { paddingHorizontal: PADDING, paddingBottom: 12, color: '#ff9a8a', fontSize: 16 },
});
