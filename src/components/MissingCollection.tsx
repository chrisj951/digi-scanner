import { StyleSheet, View } from 'react-native';

import { Notice } from './Notice';

export function MissingCollection() {
  return (
    <View style={styles.container}>
      <Notice message="This collection no longer exists." />
    </View>
  );
}

const styles = StyleSheet.create({ container: { padding: 20 } });
