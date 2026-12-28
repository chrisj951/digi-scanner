import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { useCollections } from '../collections/CollectionsProvider';
import { DECK_SIZE, MAX_DIGI_EGGS } from '../collections/deck.ts';
import { CollectionNameForm } from '../components/CollectionNameForm';

export function NewCollectionScreen() {
  const router = useRouter();
  const { collections, create } = useCollections();
  const [isDeck, setIsDeck] = useState(false);

  function startScanning(name: string) {
    const id = create(name, { isDeck });
    // Scanning leads back to the collection.
    router.replace(`/collection/${id}`);
    router.push(`/collection/${id}/scan`);
  }

  return (
    <CollectionNameForm
      takenNames={collections.map(({ name }) => name)}
      submitLabel="Start scanning"
      onSubmit={startScanning}
    >
      <View style={styles.setting}>
        <View style={styles.description}>
          <Text style={styles.label}>Make it a deck</Text>
          <Text style={styles.text}>
            {DECK_SIZE} cards and up to {MAX_DIGI_EGGS} Digi-Eggs, following the limits for each
            card
          </Text>
        </View>
        <Switch
          accessibilityLabel="Make it a deck"
          value={isDeck}
          onValueChange={setIsDeck}
          trackColor={{ true: '#ffb545' }}
          thumbColor="#ffffff"
        />
      </View>
    </CollectionNameForm>
  );
}

const styles = StyleSheet.create({
  setting: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  description: { flex: 1, gap: 2 },
  label: { color: '#ffffff', fontSize: 16 },
  text: { color: '#b8c0cc', fontSize: 15 },
});
