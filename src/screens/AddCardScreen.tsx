import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Card } from '../cards/types.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import { countTopCopies, type Collection, type CollectionChange } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { CardCounter } from '../components/CardCounter';
import { formatCards } from '../components/formatCount.ts';
import { MissingCollection } from '../components/MissingCollection';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';

export function AddCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change } = useCollections();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;
  return <CardAdder collection={collection} onChange={(c) => change(id, c)} />;
}

type Props = { collection: Collection; onChange: (change: CollectionChange) => void };

/** Adds cards that are found by name or number to the top of a collection. */
function CardAdder({ collection, onChange }: Props) {
  const catalogState = useCardCatalog();
  const { name, scans, lastScanned } = collection;

  /** Until then, the last scanned card is one that was not chosen here. */
  const [hasAdded, setHasAdded] = useState(false);

  function add(card: Card) {
    onChange({ type: 'scanned', card });
    setHasAdded(true);
  }

  function renderSearch() {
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
      <CardSearch catalog={catalogState.catalog} onSelect={add} />
    );
  }

  return (
    <View style={styles.screen}>
      {/* Above the search, where the keyboard can't cover it. */}
      <Text style={styles.total}>
        {name}: {formatCards(scans.length)}
      </Text>
      {hasAdded && lastScanned && (
        <CardCounter
          card={lastScanned}
          count={countTopCopies(collection)}
          onAdd={() => onChange({ type: 'copyAdded' })}
          onRemove={() => onChange({ type: 'copyRemoved' })}
        />
      )}
      {renderSearch()}
    </View>
  );
}

type CardSearchProps = { catalog: CardCatalog; onSelect: (card: Card) => void };

function CardSearch({ catalog, onSelect }: CardSearchProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const cards = useMemo(() => catalog.search(query), [catalog, query]);

  function select(card: Card) {
    onSelect(card);
    setQuery(''); // Ready for the next card.
  }

  return (
    <>
      <TextField
        accessibilityLabel="Search all cards"
        placeholder="Search by card name or number"
        value={query}
        onChangeText={setQuery}
        returnKeyType="search"
        autoFocus
      />
      <FlatList
        style={styles.results}
        data={cards}
        keyExtractor={({ number }) => number}
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          <Text style={styles.hint}>
            {query.trim() === ''
              ? 'The card you choose is added on top of the stack.'
              : 'No matching card. New cards may need a refresh of the card list in Settings.'}
          </Text>
        }
        renderItem={({ item: card }) => (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Add ${card.name}, ${card.number}`}
            onPress={() => select(card)}
            style={styles.row}
          >
            <Text style={styles.name}>{card.name}</Text>
            <Text style={styles.number}>{card.number}</Text>
          </TouchableOpacity>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  total: { color: '#b8c0cc', fontSize: 16 },
  results: { flex: 1 },
  hint: { color: '#b8c0cc', fontSize: 16, marginTop: 12 },
  row: {
    minHeight: 56,
    justifyContent: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2a3242',
  },
  name: { color: '#ffffff', fontSize: 18 },
  number: { color: '#ffb545', fontSize: 15, marginTop: 2 },
});
