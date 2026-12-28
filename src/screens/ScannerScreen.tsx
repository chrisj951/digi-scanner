import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useCameraDevice, useCameraPermission } from 'react-native-vision-camera';

import { useCardCatalog } from '../cards/useCardCatalog.ts';
import {
  countTopCopies,
  type Collection,
  type CollectionChange,
} from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { useRecordScans } from '../collections/useRecordScans.ts';
import { BottomBar } from '../components/BottomBar';
import { Button } from '../components/Button';
import { CardCounter } from '../components/CardCounter';
import { formatCards } from '../components/formatCount.ts';
import { MissingCollection } from '../components/MissingCollection';
import { Notice } from '../components/Notice';
import { TextScannerCamera } from '../scanner/TextScannerCamera';
import { useCardIdentifier } from '../scanner/useCardIdentifier.ts';

export function ScannerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change } = useCollections();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;
  return <CollectionScanner collection={collection} onChange={(c) => change(id, c)} />;
}

type Props = { collection: Collection; onChange: (change: CollectionChange) => void };

/** Adds the cards that the camera sees to the top of a collection. */
function CollectionScanner({ collection, onChange }: Props) {
  // Nobody touches the phone while placing cards, so it would lock itself.
  useKeepAwake('scanning');

  const router = useRouter();
  const device = useCameraDevice('back');
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const catalogState = useCardCatalog();
  const { card, scanCount, handleRead, handleThumbnail } = useCardIdentifier(
    catalogState.status === 'ready' ? catalogState.catalog : null,
  );
  useRecordScans({ card, scanCount }, collection.scans.at(-1)?.card ?? null, onChange);

  const start = useRef(() => onChange({ type: 'scanningStarted' }));
  useEffect(() => start.current(), []);

  useEffect(() => {
    if (canRequestPermission) void requestPermission();
  }, [canRequestPermission, requestPermission]);

  function renderLastScanned() {
    if (!collection.lastScanned) return <Notice message="Place a card in view of the camera" />;
    return (
      <CardCounter
        card={collection.lastScanned}
        count={countTopCopies(collection)}
        onAdd={() => onChange({ type: 'copyAdded' })}
        onRemove={() => onChange({ type: 'copyRemoved' })}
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
        <TextScannerCamera
          style={StyleSheet.absoluteFill}
          device={device}
          onRead={handleRead}
          onThumbnail={handleThumbnail}
        />
      )}
      <BottomBar>{renderStatus()}</BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  status: { gap: 16 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  total: { flex: 1, color: '#b8c0cc', fontSize: 16 },
});
