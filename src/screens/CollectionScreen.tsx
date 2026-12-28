import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { preloadCardPhotos } from '../cards/preloadCardPhotos.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { ActionBar } from '../components/ActionBar';
import { Button } from '../components/Button';
import { formatCards } from '../components/formatCount.ts';
import { HeaderButton } from '../components/HeaderButton';
import { MissingCollection } from '../components/MissingCollection';
import { ScanRow } from '../components/ScanRow';

/**
 * Lists every card of a collection in the order they were scanned, or inverted, with the top of
 * the physical stack first. Inverting only changes the view: cards keep their positions.
 */
export function CollectionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change, remove } = useCollections();
  const collection = collections.find((other) => other.id === id);
  const [isInverted, setIsInverted] = useState(false);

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
        data={isInverted ? [...scans].reverse() : scans}
        keyExtractor={(scan) => String(scan.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <Text style={styles.headerText}>{total}</Text>
              <Button label="Delete" variant="secondary" onPress={confirmDelete} />
              <Button
                label="Rename"
                variant="secondary"
                onPress={() => router.push(`/collection/${id}/rename`)}
              />
            </View>
            <View style={styles.headerRow}>
              <Text style={styles.headerText}>
                {isInverted ? 'Top of the stack first' : 'Bottom of the stack first'}
              </Text>
              <Button
                label="Invert list"
                variant="secondary"
                onPress={() => setIsInverted(!isInverted)}
              />
            </View>
          </View>
        }
        renderItem={({ item: scan, index }) => (
          <ScanRow
            position={isInverted ? scans.length - index : index + 1}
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
  header: { gap: 8, marginBottom: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerText: { flex: 1, color: '#b8c0cc', fontSize: 16 },
});
