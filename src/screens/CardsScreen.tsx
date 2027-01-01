import { useRouter } from 'expo-router';
import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import { matchesFilter, type CardFilter } from '../cards/cardFilter.ts';
import { createCardMatcher } from '../cards/cardSearch.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { countAllOwned } from '../collections/ownership.ts';
import { CardTile, useTileColumns } from '../components/CardTile';
import { FilterEditor } from '../components/FilterEditor';
import { formatCards } from '../components/formatCount.ts';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { useBackAction } from '../components/useBackAction.ts';

/** Shows all known cards, and searches them. */
export function CardsScreen() {
  const catalogState = useCardCatalog();
  if (catalogState.status === 'ready') return <CardBrowser catalog={catalogState.catalog} />;
  return (
    <View style={styles.notice}>
      {catalogState.status === 'loading' ? (
        <Notice message="Loading card list…" />
      ) : (
        <Notice
          message="Could not download the card list. Check your connection."
          action={{ label: 'Try again', onPress: catalogState.retry }}
        />
      )}
    </View>
  );
}

function CardBrowser({ catalog }: { catalog: CardCatalog }) {
  const router = useRouter();
  const columns = useTileColumns();
  const { arrangement } = useCollections();
  const ownedCounts = useMemo(() => countAllOwned(arrangement), [arrangement]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CardFilter>([]);
  const clearAll = useCallback(() => {
    setQuery('');
    setFilter([]);
  }, []);
  useBackAction(query.trim() !== '' || filter.length > 0, clearAll);
  // Typing stays smooth while thousands of cards are searched.
  const searched = useDeferredValue(query);
  const cards = useMemo(() => {
    const matchesQuery = searched.trim() === '' ? () => true : createCardMatcher(searched);
    return catalog.findAll(
      (card, details) => matchesQuery(card) && matchesFilter(filter, card, details),
    );
  }, [catalog, searched, filter]);

  return (
    <View style={styles.screen}>
      <View style={styles.search}>
        <TextField
          accessibilityLabel="Search all cards"
          placeholder="Search by card name or number"
          value={query}
          onChangeText={setQuery}
          onClear={() => setQuery('')}
          returnKeyType="search"
        />
      </View>
      <FlatList
        key={columns} // The number of columns can't change.
        numColumns={columns}
        initialNumToRender={4} // Rows that fit on a phone. More would hold up the first ones.
        data={cards}
        keyExtractor={({ number }) => number}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <View style={styles.header}>
            <FilterEditor catalog={catalog} filter={filter} onChange={setFilter} />
            <Text accessibilityLiveRegion="polite" style={styles.text}>
              {formatCards(cards.length)}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.text}>
            No matching card. New cards may need a refresh of the card list in Settings.
          </Text>
        }
        renderItem={({ item: card }) => (
          <CardTile
            card={card}
            caption={card.number}
            accessibilityLabel={`Show ${toTcgplayerName(card)}, ${card.number}`}
            columns={columns}
            ownedCount={ownedCounts.get(card.number)}
            onOpen={() => router.push(`/card/${encodeURIComponent(card.number)}`)}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  notice: { padding: 20 },
  search: { paddingHorizontal: 20, paddingVertical: 12 },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  header: { gap: 12, marginBottom: 8 },
  text: { color: '#b8c0cc', fontSize: 16 },
});
