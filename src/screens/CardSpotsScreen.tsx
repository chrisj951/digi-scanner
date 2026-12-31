import { Stack, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import { findPositions } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { formatCards } from '../components/formatCount.ts';
import { MissingCollection } from '../components/MissingCollection';

/** Lists where one card lies in a collection. */
export function CardSpotsScreen() {
  const { id, number } = useLocalSearchParams<{ id: string; number: string }>();
  const { collections } = useCollections();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;

  const { name, scans } = collection;
  const card = scans.find((scan) => scan.card.number === number)?.card;
  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <FlatList
        data={findPositions(collection, number)}
        keyExtractor={String}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.name}>{card && toTcgplayerName(card)}</Text>
            <Text style={styles.number}>{number}</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.detail}>This card is not in {name}.</Text>}
        renderItem={({ item: position }) => (
          <View style={styles.row}>
            <Text style={styles.position}>Card {position}</Text>
            <Text style={styles.detail}>{formatCards(scans.length - position)} on top of it</Text>
          </View>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: 20 },
  header: { marginBottom: 16 },
  name: { color: '#ffffff', fontSize: 22, fontWeight: '600' },
  number: { color: '#ffb545', fontSize: 16, marginTop: 4 },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#2a3242' },
  position: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  detail: { color: '#b8c0cc', fontSize: 15, marginTop: 2 },
});
