import { StyleSheet, View } from 'react-native';

import { Notice } from '../components/Notice';

/** Reading cards needs the camera and text recognition of a phone. */
export function ScannerScreen() {
  return (
    <View style={styles.screen}>
      <Notice message="Scanning cards is only possible in the Android app." />
    </View>
  );
}

const styles = StyleSheet.create({ screen: { padding: 20 } });
