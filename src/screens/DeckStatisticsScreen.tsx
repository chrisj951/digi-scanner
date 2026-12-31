import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { CardColor, CardType } from '../cards/types.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { readStatistics } from '../collections/deckStatistics.ts';
import { BarChart } from '../components/BarChart';
import { formatCards } from '../components/formatCount.ts';
import { MissingCollection } from '../components/MissingCollection';
import { Notice } from '../components/Notice';

const TYPE_LABELS: Record<CardType, string> = {
  Digimon: 'Digimon',
  'Digi-Egg': 'Digi-Eggs',
  Tamer: 'Tamers',
  Option: 'Options',
  Dual: 'Dual cards',
};

/** Like on the cards, but bright enough for the dark background. */
const BAR_COLORS: Record<CardColor, string> = {
  Red: '#e5484d',
  Blue: '#3b8eea',
  Yellow: '#f2cf3a',
  Green: '#30a46c',
  Black: '#6f7785',
  Purple: '#9a66d9',
  White: '#f4f5f7',
};

/** Shows what the main deck consists of. */
export function DeckStatisticsScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections } = useCollections();
  const catalogState = useCardCatalog();
  const deck = collections.find((collection) => collection.id === id);
  if (!deck) return <MissingCollection />;

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}>
      <Text style={styles.name}>{deck.name}</Text>
      {catalogState.status === 'loading' && <Notice message="Loading card list…" />}
      {catalogState.status === 'error' && (
        <Notice
          message="Could not download the card list. Check your connection."
          action={{ label: 'Try again', onPress: catalogState.retry }}
        />
      )}
      {catalogState.status === 'ready' && <Statistics deck={deck} catalog={catalogState.catalog} />}
    </ScrollView>
  );
}

function Statistics({ deck, catalog }: { deck: Collection; catalog: CardCatalog }) {
  const { cardCount, unknownCount, types, levels, colors, costs } = readStatistics(deck, (number) =>
    catalog.findDetails(number),
  );
  return (
    <>
      <Text style={styles.text}>Main deck: {formatCards(cardCount)}, without Digi-Eggs</Text>
      {unknownCount > 0 && (
        <Text style={styles.text}>
          {formatCards(unknownCount)} without details, not counted here. Refresh the card list in
          Settings.
        </Text>
      )}
      {cardCount > 0 && (
        <>
          <BarChart
            title="Card types"
            bars={types.map(({ value, count }) => ({ label: TYPE_LABELS[value], count }))}
          />
          {levels.length > 0 && (
            <BarChart
              title="Digimon levels"
              bars={levels.map(({ value, count }) => ({
                label: value === null ? 'No level' : `Level ${value}`,
                count,
              }))}
            />
          )}
          <BarChart
            title="Colors"
            note="Cards with several colors count for each of them."
            bars={colors.map(({ value, count }) => ({
              label: value,
              count,
              color: BAR_COLORS[value],
            }))}
          />
          <BarChart
            title="Play or use costs"
            bars={costs.map(({ value, count }) => ({
              label: value === null ? 'No cost' : `Cost ${value}`,
              count,
            }))}
          />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 20 },
  name: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  text: { color: '#b8c0cc', fontSize: 16 },
});
