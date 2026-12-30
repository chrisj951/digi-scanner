import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { artOf } from '../cards/cardPhoto.ts';
import type { CardDetails, EffectKind } from '../cards/types.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { CardPhoto } from '../components/CardPhoto';
import { formatCardNumber } from '../components/formatCardNumber.ts';
import { Notice } from '../components/Notice';

const EFFECT_TITLES: [EffectKind, string][] = [
  ['requirements', 'Special requirements'],
  ['main', 'Effect'],
  ['option', 'Option effect'],
  ['inherited', 'Inherited effect'],
  ['link', 'Link effect'],
  ['security', 'Security effect'],
  ['overflow', 'ACE overflow'],
];

type Params = {
  number: string;
  /** Where the card was opened from, if it was a collection or deck. */
  collectionId?: string;
  /** Which copy was opened. Without it, that is all of them. */
  scanId?: string;
};

/**
 * Shows an image of one card and everything the card list knows about it. If it was opened from a
 * collection or deck, it can be swapped to another art there.
 */
export function CardDetailsScreen() {
  const insets = useSafeAreaInsets();
  const { number, collectionId, scanId } = useLocalSearchParams<Params>();
  const { collections, change } = useCollections();
  const collection = collections.find(({ id }) => id === collectionId);
  const scans = (collection?.scans ?? []).filter(({ id, card }) =>
    scanId ? id === Number(scanId) : card.number === number,
  );
  const shown = scans[0]?.card ?? { number };
  const catalogState = useCardCatalog();

  function renderContent() {
    if (catalogState.status === 'loading') return <Notice message="Loading card list…" />;
    if (catalogState.status === 'error') {
      return (
        <Notice
          message="Could not download the card list. Check your connection."
          action={{ label: 'Try again', onPress: catalogState.retry }}
        />
      );
    }
    const card = catalogState.catalog.findByNumber(number);
    const details = catalogState.catalog.findDetails(number);
    return (
      <>
        {card && (
          <Text accessibilityRole="header" style={styles.name}>
            {card.name}
          </Text>
        )}
        <Text style={styles.number}>{formatCardNumber(shown)}</Text>
        <CardPhoto
          card={shown}
          swap={
            collection && scans.length > 0
              ? {
                  label:
                    scans.length > 1
                      ? `Use this art for all ${scans.length} copies`
                      : 'Use this art',
                  // Copies in a deck can have different arts.
                  isUsed: (art) => scans.every(({ card }) => artOf(card) === art),
                  onSwap: (art) =>
                    change(collection.id, {
                      type: 'artSwapped',
                      scanIds: scans.map(({ id }) => id),
                      art,
                    }),
                }
              : undefined
          }
        />
        {details ? (
          <Details details={details} />
        ) : (
          <Notice message="There are no details for this card yet. Refresh the card list in Settings." />
        )}
      </>
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.screen, { paddingBottom: insets.bottom + 20 }]}>
      {renderContent()}
    </ScrollView>
  );
}

function Details({ details }: { details: CardDetails }) {
  const { effects, alternateDigivolutions = [] } = details;
  const alternateCosts = alternateDigivolutions.flatMap(({ cost }) => cost ?? []);
  const facts: [string, string | number | undefined][] = [
    ['Type', details.type],
    ['Color', details.colors.join(', ')],
    ['Level', details.level],
    ['DP', details.dp],
    ['Play or use cost', details.playCost],
    ['Digivolve cost', details.digivolveCost],
    ['Alternate digivolve cost', alternateCosts.join(', ')],
    ['Link DP', details.linkDp],
    ['Attribute', details.attribute],
    ['Traits', details.traits.join(', ')],
    ['Rarity', details.rarity],
    ['Keywords', details.keywords.join(', ')],
  ];
  return (
    <>
      {facts.map(([label, value]) => {
        // Zero is a value, such as a digivolve cost of 0.
        const shown = value === undefined || value === '' ? '–' : String(value);
        return (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}: ${shown === '–' ? 'none' : shown}`}
            style={styles.fact}
          >
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{shown}</Text>
          </View>
        );
      })}
      <Effect
        title="Alternate digivolution"
        text={alternateDigivolutions.map(({ text }) => text).join('\n')}
      />
      {EFFECT_TITLES.map(([kind, title]) => (
        <Effect key={kind} title={title} text={effects[kind]} />
      ))}
    </>
  );
}

function Effect({ title, text }: { title: string; text?: string }) {
  if (!text) return null;
  return (
    <View style={styles.effect}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20 },
  name: { color: '#ffffff', fontSize: 22, fontWeight: '600' },
  number: { color: '#ffb545', fontSize: 16, marginTop: 4, marginBottom: 16 },
  fact: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2a3242',
  },
  label: { width: 130, color: '#b8c0cc', fontSize: 16 },
  value: { flex: 1, color: '#ffffff', fontSize: 16 },
  effect: { marginTop: 20, gap: 6 },
  title: { color: '#ffb545', fontSize: 16, fontWeight: '600' },
  text: { color: '#ffffff', fontSize: 16, lineHeight: 23 },
});
