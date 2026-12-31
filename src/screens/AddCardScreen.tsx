import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import {
  countLastScanned,
  findLastCopy,
  type Collection,
  type CollectionChange,
} from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { useDeckRules } from '../collections/useDeckRules.ts';
import { ArtPicker } from '../components/ArtPicker';
import { CardCounter } from '../components/CardCounter';
import { CardSummary } from '../components/CardSummary';
import { formatCards } from '../components/formatCount.ts';
import { MissingCollection } from '../components/MissingCollection';
import { Notice } from '../components/Notice';
import { RefusalMessage } from '../components/RefusalMessage';
import { TextField } from '../components/TextField';

export function AddCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change } = useCollections();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;
  return <CardAdder collection={collection} onChange={(c) => change(id, c)} />;
}

type Props = { collection: Collection; onChange: (change: CollectionChange) => void };

/** Adds cards that are found by name or number to a deck or to the top of a stack. */
function CardAdder({ collection, onChange }: Props) {
  const catalogState = useCardCatalog();
  const catalog = catalogState.status === 'ready' ? catalogState.catalog : null;
  const { change, refusal } = useDeckRules(collection, catalog, onChange);
  const { name, scans, lastScanned, isDeck } = collection;

  /** Until then, the last scanned card is one that was not chosen here. */
  const [hasAdded, setHasAdded] = useState(false);
  const lastCopy = findLastCopy(collection);

  function add(card: Card) {
    if (change({ type: 'scanned', card })) setHasAdded(true);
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
      <CardSearch
        catalog={catalogState.catalog}
        hint={`The card you choose is added ${isDeck ? 'to the deck' : 'on top of the stack'}.`}
        onSelect={add}
      />
    );
  }

  return (
    <View style={styles.screen}>
      {/* Above the search, where the keyboard can't cover it. */}
      <Text style={styles.total}>
        {name}: {formatCards(scans.length)}
      </Text>
      {hasAdded && lastScanned && (
        <>
          <CardCounter
            card={lastScanned}
            count={countLastScanned(collection)}
            onAdd={() => change({ type: 'copyAdded' })}
            onRemove={() => change({ type: 'copyRemoved' })}
          />
          <ArtPicker
            card={lastScanned}
            // Only the card added last gets the art, as copies below it may have another one.
            onPick={
              lastCopy && ((art) => change({ type: 'artSwapped', scanIds: [lastCopy.id], art }))
            }
          />
        </>
      )}
      <RefusalMessage refusal={refusal} />
      {renderSearch()}
    </View>
  );
}

type CardSearchProps = { catalog: CardCatalog; hint: string; onSelect: (card: Card) => void };

function CardSearch({ catalog, hint, onSelect }: CardSearchProps) {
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
              ? hint
              : 'No matching card. New cards may need a refresh of the card list in Settings.'}
          </Text>
        }
        renderItem={({ item: card }) => (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Add ${toTcgplayerName(card)}, ${card.number}`}
            onPress={() => select(card)}
            style={styles.row}
          >
            {/* Next to the image, long names would wrap and make the row taller. */}
            <CardSummary card={card} number={card.number} nameLines={1} />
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
});
