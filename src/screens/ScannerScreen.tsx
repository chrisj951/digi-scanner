import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useCameraDevice, useCameraPermission } from 'react-native-vision-camera';

import { useCardCatalog } from '../cards/useCardCatalog.ts';
import {
  countLastScanned,
  findLastCopy,
  type Collection,
  type CollectionChange,
} from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import type { Destination } from '../collections/ownership.ts';
import { useStackInHand } from '../collections/useStackInHand.ts';
import { useDeckRules } from '../collections/useDeckRules.ts';
import { useRecordScans } from '../collections/useRecordScans.ts';
import { BottomBar } from '../components/BottomBar';
import { Button } from '../components/Button';
import { CardCounter } from '../components/CardCounter';
import { formatCards } from '../components/formatCount.ts';
import { MissingCollection } from '../components/MissingCollection';
import { Notice } from '../components/Notice';
import { RefusalMessage } from '../components/RefusalMessage';
import { useDestinationPicker } from '../components/useDestinationPicker';
import { TextScannerCamera } from '../scanner/TextScannerCamera';
import { starMark } from '../scanner/marks.ts';
import { useAreaReader } from '../scanner/useAreaReader.ts';
import { useArtReader } from '../scanner/useArtReader.ts';
import { useCardIdentifier } from '../scanner/useCardIdentifier.ts';
import { useScanFeedback } from '../scanner/useScanFeedback.ts';

export function ScannerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change, takeOut } = useCollections();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;
  return (
    <CollectionScanner
      collection={collection}
      onChange={(requested) => change(id, requested)}
      onTakeOut={(scanId, destination) => takeOut(id, [scanId], destination)}
    />
  );
}

type Props = {
  collection: Collection;
  onChange: (change: CollectionChange) => void;
  onTakeOut: (scanId: number, destination: Destination) => void;
};

/** Adds the cards that the camera sees to a deck or to the top of a stack. */
function CollectionScanner({ collection: saved, onChange, onTakeOut }: Props) {
  const collection = useStackInHand(saved);
  // Nobody touches the phone while placing cards, so it would lock itself.
  useKeepAwake('scanning');

  const router = useRouter();
  const device = useCameraDevice('back');
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const catalogState = useCardCatalog();
  const catalog = catalogState.status === 'ready' ? catalogState.catalog : null;
  const { card, scanCount, handleRead, handleThumbnail } = useCardIdentifier(catalog);
  const feedback = useScanFeedback(scanCount);
  const { change, refusal } = useDeckRules(collection, catalog, onChange);
  const { askDestination, picker } = useDestinationPicker();
  const top = collection.scans.at(-1);
  const topCard = top?.card ?? null;
  // A card that was added to a deck by name is not in view, so the same one is another card.
  const isTopScanned = top?.plannedAt === undefined;
  useRecordScans({ card, scanCount }, isTopScanned ? topCard : null, change);

  const starReader = useAreaReader(starMark, catalog, { card, scanCount }, (scanned, stars) =>
    change({ type: 'starsCounted', card: scanned, stars }),
  );
  const artReader = useArtReader(catalog, { card, scanCount }, (scanned, arts) =>
    change({ type: 'artRecognized', card: scanned, arts }),
  );

  const start = useRef(() => change({ type: 'scanningStarted', topCard }));
  useEffect(() => void start.current(), []);

  useEffect(() => {
    if (canRequestPermission) void requestPermission();
  }, [canRequestPermission, requestPermission]);

  function removeOne() {
    const { id: scanId, plannedAt } = findLastCopy(collection)!;
    // Its card is from a collection, and does not go back to its old place there by itself.
    const isAsked =
      plannedAt !== undefined &&
      askDestination({
        deckId: collection.id,
        scanIds: [scanId],
        onPick: (destination) => onTakeOut(scanId, destination),
      });
    // If it was scanned for a copy that the deck missed, that one is missing again.
    if (!isAsked) change({ type: 'removed', scanId, isUndone: true });
  }

  function renderLastScanned() {
    if (!collection.lastScanned) return <Notice message="Place a card in view of the camera" />;
    return (
      <CardCounter
        card={collection.lastScanned}
        count={countLastScanned(collection)}
        onAdd={() => change({ type: 'copyAdded' })}
        onRemove={removeOne}
      />
    );
  }

  function renderStatus() {
    if (!hasPermission) {
      return (
        <Notice
          message="Camera access is needed to scan cards."
          action={
            canRequestPermission
              ? { label: 'Allow camera', onPress: () => void requestPermission() }
              : { label: 'Open settings', onPress: () => void Linking.openSettings() }
          }
        />
      );
    }
    if (!device) return <Notice message="No back camera was found on this device." />;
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
      <View style={styles.status}>
        <RefusalMessage refusal={refusal} />
        {renderLastScanned()}
        <View style={styles.footer}>
          <Text style={styles.total}>
            {collection.name}: {formatCards(collection.scans.length)}
          </Text>
          <Button label="Done" onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {hasPermission && device && (
        <View style={styles.camera}>
          <TextScannerCamera
            style={StyleSheet.absoluteFill}
            device={device}
            onRead={handleRead}
            onStarArea={starReader.handleArea}
            readsArt={artReader.readsArt}
            onArtArea={artReader.handleArea}
            onThumbnail={(thumbnail) => {
              handleThumbnail(thumbnail);
              feedback.handleThumbnail(thumbnail);
              starReader.handleThumbnail(thumbnail);
              artReader.handleThumbnail(thumbnail);
            }}
          />
          <View
            accessible
            accessibilityLabel={feedback.isScanned ? 'Card scanned' : 'Waiting for a card'}
            pointerEvents="none"
            style={[styles.border, feedback.isScanned && styles.scannedBorder]}
          />
        </View>
      )}
      <BottomBar>{renderStatus()}</BottomBar>
      {picker}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#000000' },
  camera: { flex: 1, overflow: 'hidden' },
  // Lies over the picture, so that it doesn't change the size of the camera.
  border: { ...StyleSheet.absoluteFill, borderWidth: 6, borderColor: '#ffffff' },
  scannedBorder: { borderColor: '#3ddc6f' },
  status: { gap: 16 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  total: { flex: 1, color: '#b8c0cc', fontSize: 16 },
});
