import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { findRefusal, readDeck } from '../collections/deck.ts';
import { countOwned, type PlannedCard } from '../collections/ownership.ts';
import { useDeckRules } from '../collections/useDeckRules.ts';
import { ActionBar } from '../components/ActionBar';
import { ArtPicker } from '../components/ArtPicker';
import { Button } from '../components/Button';
import { CardListNotice } from '../components/CardListNotice';
import { formatCardNumber } from '../components/formatCardNumber.ts';
import { describeOwned } from '../components/formatOwnership.ts';
import { MissingCollection } from '../components/MissingCollection';
import { Notice } from '../components/Notice';
import { RefusalMessage } from '../components/RefusalMessage';
import { useSourcePicker } from '../components/useSourcePicker';

/** Adds a card that was found by name, in the art that is picked here. */
export function PickArtScreen() {
  const { id, number } = useLocalSearchParams<{ id: string; number: string }>();
  const { collections } = useCollections();
  const catalogState = useCardCatalog();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;
  if (catalogState.status !== 'ready') {
    return (
      <View style={styles.content}>
        <CardListNotice state={catalogState} />
      </View>
    );
  }
  const { catalog } = catalogState;
  const card = catalog.findByNumber(number);
  if (!card) {
    return (
      <View style={styles.content}>
        <Notice message="This card is not in the card list. Refresh it in Settings." />
      </View>
    );
  }
  return <CardAdder collection={collection} catalog={catalog} card={card} />;
}

type Props = { collection: Collection; catalog: CardCatalog; card: Card };

function CardAdder({ collection, catalog, card }: Props) {
  const router = useRouter();
  const { id, isDeck } = collection;
  const { collections, change: changeSaved } = useCollections();
  const { change, refusal } = useDeckRules(collection, catalog, (c) => changeSaved(id, c));
  const { pickSource, picker } = useSourcePicker();
  const [art, setArt] = useState(0);
  const picked: Card = art === 0 ? card : { ...card, art };

  function addPlanned(planned: PlannedCard) {
    const isAdded = change({ type: 'scanned', ...planned });
    // Past the search, which is done.
    if (isAdded) router.dismissTo(`/collection/${id}`);
  }

  function add() {
    const findDetails = (cardNumber: string) => catalog.findDetails(cardNumber);
    // Cards that the deck refuses are not taken from anywhere.
    if (isDeck && !findRefusal(readDeck(collection, findDetails), picked, findDetails)) {
      pickSource(id, picked, addPlanned);
    } else addPlanned({ card: picked });
  }

  return (
    <View style={styles.screen}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View>
          <Text accessibilityRole="header" style={styles.name}>
            {toTcgplayerName(card)}
          </Text>
          <Text style={styles.number}>{formatCardNumber(picked)}</Text>
          {isDeck && (
            <Text style={styles.owned}>
              {describeOwned(countOwned(collections, card.number, id))}
            </Text>
          )}
        </View>
        <ArtPicker card={picked} onPick={setArt} />
      </ScrollView>
      <ActionBar>
        <View style={styles.action}>
          <RefusalMessage refusal={refusal} />
          <Button label={isDeck ? 'Add to deck' : 'Add to collection'} onPress={add} />
        </View>
      </ActionBar>
      {picker}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 20, gap: 16 },
  name: { color: '#ffffff', fontSize: 22, fontWeight: '600' },
  number: { color: '#ffb545', fontSize: 16, marginTop: 4 },
  owned: { color: '#8ec5ff', fontSize: 16, marginTop: 4 },
  action: { flex: 1, gap: 12 },
});
