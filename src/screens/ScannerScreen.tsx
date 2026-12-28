import { useEffect } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useCameraDevice, useCameraPermission } from 'react-native-vision-camera';

import { useCardCatalog } from '../cards/useCardCatalog.ts';
import { BottomBar } from '../components/BottomBar';
import { IdentifiedCard } from '../components/IdentifiedCard';
import { Notice } from '../components/Notice';
import { TextScannerCamera } from '../scanner/TextScannerCamera';
import { useCardIdentifier } from '../scanner/useCardIdentifier.ts';

export function ScannerScreen() {
  const device = useCameraDevice('back');
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const catalogState = useCardCatalog();
  const { card, scanCount, handleRead, handleThumbnail } = useCardIdentifier(
    catalogState.status === 'ready' ? catalogState.catalog : null,
  );

  useEffect(() => {
    if (canRequestPermission) void requestPermission();
  }, [canRequestPermission, requestPermission]);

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
    return <IdentifiedCard card={card} scanCount={scanCount} />;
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
});
