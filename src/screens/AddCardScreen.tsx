import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import { photoIdOf } from '../cards/cardPhoto.ts';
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
import { findRefusal, readDeck } from '../collections/deck.ts';
import { countOwned, findCopySources } from '../collections/ownership.ts';
import { useStackInHand } from '../collections/useStackInHand.ts';
import { useDeckRules } from '../collections/useDeckRules.ts';
import { ArtPicker } from '../components/ArtPicker';
import { CardCounter } from '../components/CardCounter';
import { CardSummary } from '../components/CardSummary';
import { formatCards } from '../components/formatCount.ts';
import { describeOwned, describeSources } from '../components/formatOwnership.ts';
import { MissingCollection } from '../components/MissingCollection';
import { Notice } from '../components/Notice';
import { RefusalMessage } from '../components/RefusalMessage';
import { useDestinationPicker } from '../components/useDestinationPicker';
import { useSourcePicker } from '../components/useSourcePicker';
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
function CardAdder({ collection: saved, onChange }: Props) {
  const collection = useStackInHand(saved);
  const catalogState = useCardCatalog();
  const catalog = catalogState.status === 'ready' ? catalogState.catalog : null;
  const { change, refusal } = useDeckRules(collection, catalog, onChange);
  const { name, scans, lastScanned, isDeck } = collection;

  /** Until then, the last scanned card is one that was not chosen here. */
  const [hasAdded, setHasAdded] = useState(false);
  const lastCopy = findLastCopy(collection);

  const { collections, takeOut } = useCollections();
  const { askDestination, picker: destinationPicker } = useDestinationPicker();
  const { pickSource, picker } = useSourcePicker();
  /** Which copies of the card added last are not simply owned. All cards of collections are. */
  function describeLastAdded(added: Card): string[] {
    const sources = findCopySources(collections, collection);
    const copies = scans.filter(({ card }) => photoIdOf(card) === photoIdOf(added));
    return describeSources(copies.map(({ id }) => sources.get(id)!));
  }

  /** Cards that the deck refuses are not taken from anywhere. */
  function takeFor(card: Card, onPick: (takenFromId?: string) => void) {
    const findDetails = (cardNumber: string) => catalog!.findDetails(cardNumber);
    if (isDeck && !findRefusal(readDeck(collection, findDetails), card, findDetails)) {
      pickSource(card, onPick);
    } else onPick();
  }

  function removeCopy(scanId: number) {
    const isAsked =
      isDeck &&
      askDestination({
        deckId: collection.id,
        scanIds: [scanId],
        onPick: (destination) => takeOut(collection.id, [scanId], destination),
      });
    if (!isAsked) change({ type: 'removed', scanId });
  }

  function add(card: Card) {
    takeFor(card, (takenFromId) => {
      if (change({ type: 'scanned', card, plannedAt: Date.now(), takenFromId })) setHasAdded(true);
    });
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
        describe={
          isDeck
            ? ({ number }) => describeOwned(countOwned(collections, number, collection.id))
            : undefined
        }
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
            onAdd={() =>
              takeFor(lastScanned, (takenFromId) =>
                change({ type: 'copyAdded', plannedAt: Date.now(), takenFromId }),
              )
            }
            onRemove={() => removeCopy(lastCopy!.id)}
          />
          {isDeck &&
            describeLastAdded(lastScanned).map((line) => (
              <Text key={line} accessibilityLiveRegion="polite" style={styles.ownership}>
                {line}
              </Text>
            ))}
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
      {picker}
      {destinationPicker}
    </View>
  );
}

type CardSearchProps = {
  catalog: CardCatalog;
  hint: string;
  /** Says more about a card that is found. */
  describe?: (card: Card) => string;
  onSelect: (card: Card) => void;
};

function CardSearch({ catalog, hint, describe, onSelect }: CardSearchProps) {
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
        renderItem={({ item: card }) => {
          const note = describe?.(card);
          return (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Add ${toTcgplayerName(card)}, ${card.number}`}
              accessibilityHint={note}
              onPress={() => select(card)}
              style={styles.row}
            >
              {/* Next to the image, long names would wrap and make the row taller. */}
              <CardSummary card={card} number={card.number} nameLines={1} note={note} />
            </TouchableOpacity>
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  total: { color: '#b8c0cc', fontSize: 16 },
  ownership: { color: '#8ec5ff', fontSize: 16 },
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
