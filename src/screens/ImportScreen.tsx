import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import { readCopiedText } from '../collections/clipboard.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { importCards, type CardImport } from '../collections/importCards.ts';
import { Button } from '../components/Button';
import { CollectionNameForm } from '../components/CollectionNameForm';
import { formatCards } from '../components/formatCount.ts';
import { Notice } from '../components/Notice';

/** More than this would push the name field off the screen. */
const SHOWN_LINES = 5;

export function ImportScreen() {
  const catalogState = useCardCatalog();
  if (catalogState.status === 'ready') return <CardImporter catalog={catalogState.catalog} />;
  return (
    <View style={styles.screen}>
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

/** Creates a collection, or a deck with `?kind=deck`, from a list that was copied elsewhere. */
function CardImporter({ catalog }: { catalog: CardCatalog }) {
  const router = useRouter();
  const isDeck = useLocalSearchParams<{ kind?: string }>().kind === 'deck';
  const { collections, create } = useCollections();
  const [pasted, setPasted] = useState<CardImport | null>(null);
  const [failed, setFailed] = useState(false);

  async function paste() {
    try {
      setPasted(importCards(await readCopiedText(), catalog));
      setFailed(false);
    } catch (error) {
      console.warn('Could not read the clipboard', error);
      setPasted(null);
      setFailed(true);
    }
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: isDeck ? 'Import deck' : 'Import collection' }} />
      <View style={styles.screen}>
        <Text style={styles.text}>
          Copy a card list from TCGplayer or digimoncard.io, then paste it here.{' '}
          {isDeck
            ? 'It becomes a new deck, which uses the cards in your collections. Those you don’t have are marked as unowned.'
            : 'It becomes a new collection in the order of the list, with the first card at the bottom of the stack.'}
        </Text>
        <Button label="Paste card list" onPress={() => void paste()} />
        {failed && <Text style={styles.error}>Could not read what you copied.</Text>}
        {pasted && <Summary {...pasted} />}
      </View>
      {pasted && pasted.cards.length > 0 && (
        <CollectionNameForm
          takenNames={collections.map(({ name }) => name)}
          isDeck={isDeck}
          submitLabel={`Import ${formatCards(pasted.cards.length)}`}
          onSubmit={(name) =>
            router.replace(`/collection/${create(name, { cards: pasted.cards, isDeck })}`)
          }
        />
      )}
    </ScrollView>
  );
}

function Summary({ cards, unreadable }: CardImport) {
  const hidden = unreadable.length - SHOWN_LINES;
  return (
    <View accessibilityLiveRegion="polite" style={styles.summary}>
      <Text style={styles.found}>
        {cards.length > 0 ? `Found ${formatCards(cards.length)}.` : 'No cards found.'}
      </Text>
      {unreadable.length > 0 && (
        <>
          <Text style={styles.error}>These lines were not recognized and will be left out:</Text>
          {unreadable.slice(0, SHOWN_LINES).map((line, index) => (
            <Text key={index} numberOfLines={1} style={styles.text}>
              {line}
            </Text>
          ))}
          {hidden > 0 && <Text style={styles.text}>and {hidden} more</Text>}
        </>
      )}
      {cards.length > 0 && <Text style={styles.question}>What do you want to name it?</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 16 },
  summary: { gap: 8 },
  found: { color: '#ffffff', fontSize: 16 },
  question: { marginTop: 8, color: '#ffffff', fontSize: 20, fontWeight: '600' },
  text: { color: '#b8c0cc', fontSize: 16 },
  error: { color: '#ff9a8a', fontSize: 16 },
});
