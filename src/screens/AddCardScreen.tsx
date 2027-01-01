import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { countAllOwned, countOwned } from '../collections/ownership.ts';
import { CardListNotice } from '../components/CardListNotice';
import { CardSummary } from '../components/CardSummary';
import { describeOwned } from '../components/formatOwnership.ts';
import { MissingCollection } from '../components/MissingCollection';
import { TextField } from '../components/TextField';

/** Finds a card by name or number to add. Its art is picked on the next screen. */
export function AddCardScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, arrangement } = useCollections();
  const ownedCounts = useMemo(() => countAllOwned(arrangement), [arrangement]);
  const catalogState = useCardCatalog();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;
  const { isDeck } = collection;

  function choose({ number }: Card) {
    Keyboard.dismiss(); // It would cover the next screen.
    router.push(`/collection/${id}/add/${number}`);
  }

  return (
    <View style={styles.screen}>
      {catalogState.status === 'ready' ? (
        <CardSearch
          catalog={catalogState.catalog}
          hint={`The card you choose is added ${isDeck ? 'to the deck' : 'on top of the stack'}.`}
          describe={
            isDeck ? ({ number }) => describeOwned(countOwned(collections, number, id)) : undefined
          }
          ownedCounts={ownedCounts}
          onSelect={choose}
        />
      ) : (
        <CardListNotice state={catalogState} />
      )}
    </View>
  );
}

type CardSearchProps = {
  catalog: CardCatalog;
  hint: string;
  /** Says more about a card that is found. */
  describe?: (card: Card) => string;
  /** How many copies are owned, by card number. */
  ownedCounts: Map<string, number>;
  onSelect: (card: Card) => void;
};

function CardSearch({ catalog, hint, describe, ownedCounts, onSelect }: CardSearchProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const cards = useMemo(() => catalog.search(query), [catalog, query]);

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
          const ownedCount = ownedCounts.get(card.number);
          return (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Choose ${toTcgplayerName(card)}, ${card.number}`}
              accessibilityHint={note ?? (ownedCount ? `${ownedCount} owned` : undefined)}
              onPress={() => onSelect(card)}
              style={styles.row}
            >
              {/* Next to the image, long names would wrap and make the row taller. */}
              <CardSummary
                card={card}
                number={card.number}
                nameLines={1}
                note={note}
                ownedCount={ownedCount}
              />
            </TouchableOpacity>
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 12, gap: 12 },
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
