import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { useCollections } from '../collections/CollectionsProvider';
import { DECK_SIZE, MAX_DIGI_EGGS } from '../collections/deck.ts';
import { CollectionNameForm } from '../components/CollectionNameForm';
import { isWindowsApp } from '../platform/isWindowsApp.ts';

/** Creates a collection, or a deck with `?kind=deck`. */
export function NewCollectionScreen() {
  const router = useRouter();
  const isDeck = useLocalSearchParams<{ kind?: string }>().kind === 'deck';
  const { collections, create } = useCollections();
  // Decks are mostly made of cards that are in a collection already, so they are not scanned again.
  const addsByName = isDeck || isWindowsApp;

  function start(name: string) {
    const id = create(name, { isDeck });
    // Adding cards leads back to the collection.
    router.replace(`/collection/${id}`);
    router.push(`/collection/${id}/${addsByName ? 'add' : 'scan'}`);
  }

  return (
    <>
      <Stack.Screen options={{ title: isDeck ? 'New deck' : 'New collection' }} />
      <CollectionNameForm
        takenNames={collections.map(({ name }) => name)}
        isDeck={isDeck}
        submitLabel={addsByName ? 'Add cards' : 'Start scanning'}
        onSubmit={start}
      >
        {isDeck && (
          <Text style={styles.text}>
            {DECK_SIZE} cards and up to {MAX_DIGI_EGGS} Digi-Eggs, within the limits for each card.
            The deck shows what breaks these rules. Cards that you add by name use those in your
            collections, or are marked as unowned. Cards that you scan into the deck count as owned
            in addition to your collections.
          </Text>
        )}
      </CollectionNameForm>
    </>
  );
}

const styles = StyleSheet.create({ text: { color: '#b8c0cc', fontSize: 16 } });
