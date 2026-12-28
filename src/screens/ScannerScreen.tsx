import { useIsFocused, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useCameraDevice, useCameraPermission } from 'react-native-vision-camera';

import { useCardCatalog } from '../cards/useCardCatalog.ts';
import { BottomBar } from '../components/BottomBar';
import { Button } from '../components/Button';
import { CardCounter } from '../components/CardCounter';
import { Notice } from '../components/Notice';
import { TextScannerCamera } from '../scanner/TextScannerCamera';
import { useCardIdentifier } from '../scanner/useCardIdentifier.ts';
import { countTopCopies } from '../session/scanSession.ts';
import { useScanSession } from '../session/ScanSessionProvider';
import { useRecordScans } from '../session/useRecordScans.ts';

export function ScannerScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const device = useCameraDevice('back');
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const catalogState = useCardCatalog();
  const { session, dispatch } = useScanSession();
  const { card, scanCount, handleRead, handleThumbnail } = useCardIdentifier(
    catalogState.status === 'ready' ? catalogState.catalog : null,
  );
  // This screen stays mounted below the list, where nothing should be added unseen.
  useRecordScans({ card, scanCount }, dispatch, !isFocused);

  useEffect(() => {
    if (canRequestPermission) void requestPermission();
  }, [canRequestPermission, requestPermission]);

  function renderLastScanned() {
    if (!session.lastScanned) return <Notice message="Place a card in view of the camera" />;
    return (
      <CardCounter
        card={session.lastScanned}
        count={countTopCopies(session)}
        onAdd={() => dispatch({ type: 'copyAdded' })}
        onRemove={() => dispatch({ type: 'copyRemoved' })}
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
          <Text style={styles.total}>{session.scans.length} scanned in total</Text>
          <Button label="Done" onPress={() => router.push('/scanned')} />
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
  total: { color: '#b8c0cc', fontSize: 16 },
});
