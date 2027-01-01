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
import { StepButton } from '../components/StepButton';
import { useSourcePicker } from '../components/useSourcePicker';

/** Adds copies of a card that was found by name, in the art that is picked here. */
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
  const [count, setCount] = useState(1);
  const picked: Card = art === 0 ? card : { ...card, art };
  const findDetails = (cardNumber: string) => catalog.findDetails(cardNumber);
  /** Whether the deck refuses this many copies. Other collections take any number. */
  const isRefused = (copies: number) =>
    Boolean(isDeck && findRefusal(readDeck(collection, findDetails), picked, findDetails, copies));

  function addPlanned(planned: PlannedCard[]) {
    const isAdded = planned.every((copy) => change({ type: 'scanned', ...copy }));
    // Past the search, which is done.
    if (isAdded) router.dismissTo(`/collection/${id}`);
  }

  function add() {
    if (!isDeck) addPlanned(Array.from({ length: count }, () => ({ card: picked })));
    // Cards that the deck refuses are not taken from anywhere. Only says why.
    else if (isRefused(count)) addPlanned([{ card: picked, plannedAt: Date.now() }]);
    else pickSource(id, picked, count, addPlanned);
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
          <View style={styles.row}>
            <StepButton
              symbol="−"
              label="One copy less"
              onPress={() => setCount(count - 1)}
              disabled={count === 1}
            />
            <Text
              style={styles.count}
              accessibilityLabel={count === 1 ? '1 copy' : `${count} copies`}
              accessibilityLiveRegion="polite"
            >
              {count}
            </Text>
            <StepButton
              symbol="+"
              label="One copy more"
              onPress={() => setCount(count + 1)}
              disabled={isRefused(count + 1)}
            />
            <View style={styles.button}>
              <Button label={isDeck ? 'Add to deck' : 'Add to collection'} onPress={add} />
            </View>
          </View>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  count: {
    minWidth: 32,
    textAlign: 'center',
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  button: { flex: 1, marginLeft: 8 },
});
