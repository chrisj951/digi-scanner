import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { preloadCardPhotos } from '../cards/preloadCardPhotos.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { ActionBar } from '../components/ActionBar';
import { Button } from '../components/Button';
import { DeckList } from '../components/DeckList';
import { formatCards, formatSize } from '../components/formatCount.ts';
import { HeaderButton } from '../components/HeaderButton';
import { MissingCollection } from '../components/MissingCollection';
import { StackList } from '../components/StackList';

/** Shows a collection as the stack that it is, or as a deck. */
export function CollectionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change, remove } = useCollections();
  const collection = collections.find((other) => other.id === id);
  const [showPictures, setShowPictures] = useState(false);

  // Also loads the pictures of cards that are added while this screen is open.
  const allScans = collection?.scans;
  useEffect(() => {
    if (allScans) preloadCardPhotos(allScans.map(({ card }) => card.number));
  }, [allScans]);

  if (!collection) return <MissingCollection />;

  const { name, scans, isDeck = false } = collection;

  function confirmDelete() {
    const kind = isDeck ? 'deck' : 'collection';
    Alert.alert(`Delete ${name}?`, `This removes the ${kind} with ${formatCards(scans.length)}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          router.back();
          remove(id);
        },
      },
    ]);
  }

  const header = (
    <>
      <View style={styles.headerRow}>
        <Text style={styles.headerText}>{formatSize(collection)}</Text>
        <Button label="Delete" variant="secondary" onPress={confirmDelete} />
        <Button
          label="Rename"
          variant="secondary"
          onPress={() => router.push(`/collection/${id}/rename`)}
        />
      </View>
      {/* Needs no confirmation, as it can be converted back without losing anything. */}
      <Button
        label={isDeck ? 'Convert to collection' : 'Convert to deck'}
        variant="secondary"
        onPress={() => change(id, { type: 'converted', isDeck: !isDeck })}
      />
    </>
  );

  const CardList = isDeck ? DeckList : StackList;
  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: name,
          headerRight: () => (
            <View style={styles.headerButtons}>
              <HeaderButton
                label={showPictures ? 'List' : 'Pictures'}
                onPress={() => setShowPictures(!showPictures)}
              />
              <HeaderButton
                label="Export"
                onPress={() => router.push(`/collection/${id}/export`)}
              />
            </View>
          ),
        }}
      />
      <CardList
        collection={collection}
        header={header}
        showPictures={showPictures}
        onOpen={(card) => router.push(`/card/${encodeURIComponent(card.number)}`)}
        onChange={(requested) => change(id, requested)}
      />
      <ActionBar>
        <Button
          label="Add by name"
          variant="secondary"
          onPress={() => router.push(`/collection/${id}/add`)}
        />
        <Button label="Scan cards" onPress={() => router.push(`/collection/${id}/scan`)} />
      </ActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerButtons: { flexDirection: 'row' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerText: { flex: 1, color: '#b8c0cc', fontSize: 16 },
});
