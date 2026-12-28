import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { preloadCardPhotos } from '../cards/preloadCardPhotos.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { ActionBar } from '../components/ActionBar';
import { Button } from '../components/Button';
import { formatCards } from '../components/formatCount.ts';
import { HeaderButton } from '../components/HeaderButton';
import { MissingCollection } from '../components/MissingCollection';
import { ScanRow } from '../components/ScanRow';

/** Lists every card of a collection in the order they were scanned, like the physical stack. */
export function CollectionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change, remove } = useCollections();
  const collection = collections.find((other) => other.id === id);

  // Also loads the pictures of cards that are added while this screen is open.
  const allScans = collection?.scans;
  useEffect(() => {
    if (allScans) preloadCardPhotos(allScans.map(({ card }) => card.number));
  }, [allScans]);

  if (!collection) return <MissingCollection />;

  const { name, scans } = collection;
  const total = formatCards(scans.length);

  function confirmDelete() {
    Alert.alert(`Delete ${name}?`, `This removes the collection with ${total}.`, [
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

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: name,
          headerRight: () => (
            <HeaderButton label="Export" onPress={() => router.push(`/collection/${id}/export`)} />
          ),
        }}
      />
      <FlatList
        data={scans}
        keyExtractor={(scan) => String(scan.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.total}>{total}</Text>
            <Button label="Delete" variant="secondary" onPress={confirmDelete} />
            <Button
              label="Rename"
              variant="secondary"
              onPress={() => router.push(`/collection/${id}/rename`)}
            />
          </View>
        }
        renderItem={({ item: scan, index }) => (
          <ScanRow
            position={index + 1}
            card={scan.card}
            onOpen={() => router.push(`/card/${encodeURIComponent(scan.card.number)}`)}
            onRemove={() => change(id, { type: 'removed', scanId: scan.id })}
          />
        )}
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
  list: { padding: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  total: { flex: 1, color: '#b8c0cc', fontSize: 16 },
});
