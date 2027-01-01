import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { loadCardPages } from '../cards/cardPagesStore.ts';
import { artOf, photoIdOf } from '../cards/cardPhoto.ts';
import { findNativeKeywords } from '../cards/keywords.ts';
import { findTcgplayerArtName, tcgplayerUrl, toTcgplayerName } from '../cards/tcgplayer.ts';
import { metaDecksUrl, tournamentDecksUrl } from '../cards/tournamentDecks.ts';
import type { CardDetails, EffectKind } from '../cards/types.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import type { Scan } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { countOwned, findPlaces } from '../collections/ownership.ts';
import { Button } from '../components/Button';
import { CardPhoto } from '../components/CardPhoto';
import { formatCardNumber, fullNameOfArt } from '../components/formatCardNumber.ts';
import { formatDate } from '../components/formatDate.ts';
import { formatPrice } from '../components/formatPrice.ts';
import { listFills } from '../components/listFills.ts';
import { Notice } from '../components/Notice';
import { PlaceRow } from '../components/PlaceRow';
import { useArtExchange } from '../components/useArtExchange';
import { showAlert } from '../platform/showAlert.ts';
import { listArtPrices } from '../prices/listArtPrices.ts';
import { usePrices } from '../prices/usePrices.ts';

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
  /** Which copies were opened there, separated by commas. They had the same art then. */
  scanIds?: string;
};

/**
 * Shows an image of one card and everything the card list knows about it. If it was opened from a
 * collection or deck, it can be swapped to another art there. A deck asks where the cards go. In a deck that misses it, a card can
 * be put there from a collection or another deck, or as a new one.
 */
export function CardDetailsScreen() {
  const insets = useSafeAreaInsets();
  const { number, collectionId, scanIds = '' } = useLocalSearchParams<Params>();
  const { collections, fill } = useCollections();
  const { pickArt, picker } = useArtExchange();
  const collection = collections.find(({ id }) => id === collectionId);
  const openedIds = scanIds.split(',').map(Number);
  const opened = (collection?.scans ?? []).filter(({ id }) => openedIds.includes(id));
  const shown = opened[0]?.card ?? { number };
  // Copies that were swapped on their own are left out from then on.
  const scans = opened.filter(({ card }) => photoIdOf(card) === photoIdOf(shown));
  const catalogState = useCardCatalog();
  useEffect(() => void loadCardPages(), []);

  const swapTo = (label: string, swapped: Scan[]) => ({
    label,
    onSwap: (art: number) =>
      pickArt(
        collection!,
        swapped.map(({ id }) => id),
        art,
      ),
  });
  let swaps: ReturnType<typeof swapTo>[] = [];
  if (collection?.isDeck && scans.length > 0) {
    // Both are there for a single copy too, so that they don't merge once the others are swapped.
    swaps = [
      swapTo(`Use this art for all copies (${scans.length})`, scans),
      // The last one, so that the others stay on screen.
      swapTo('Use this art for 1 copy', scans.slice(-1)),
    ];
  } else if (scans.length > 0) {
    swaps = [swapTo('Use this art', scans)];
  }

  const fills = collection?.isDeck
    ? listFills(
        collections,
        collection,
        scans.map(({ id }) => id),
        fill,
      )
    : [];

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
    const artName = findTcgplayerArtName(number, artOf(shown));
    const name = artName ?? (card && toTcgplayerName(card));
    // The name already says which art it is, so the number only needs its stars.
    const numbered = artName && shown.art ? { ...shown, art: undefined } : shown;
    const metaDecks = card && metaDecksUrl(card, details);
    return (
      <>
        {name && (
          <Text accessibilityRole="header" style={styles.name}>
            {name}
          </Text>
        )}
        <Text style={styles.number}>{formatCardNumber(numbered)}</Text>
        <CardPhoto card={shown} swaps={swaps} />
        {fills.length > 0 && (
          <View style={styles.links}>
            {fills.map(({ label, onPress }) => (
              <Button key={label} label={label} onPress={onPress} />
            ))}
          </View>
        )}
        {details ? (
          <Details details={details} />
        ) : (
          <Notice message="There are no details for this card yet. Refresh the card list in Settings." />
        )}
        <MarketPrices cardNumber={number} />
        <OwnedCopies cardNumber={number} />
        {card && (
          <View style={styles.links}>
            <Button
              label="Open on TCGplayer"
              onPress={() => void openWebsite('TCGplayer', tcgplayerUrl(card))}
            />
            <Button
              label="Find tournament decks"
              onPress={() => void openWebsite('DigiLab', tournamentDecksUrl(card))}
            />
            {metaDecks && (
              <Button
                label="Find meta decks"
                onPress={() => void openWebsite('DigiLab', metaDecks)}
              />
            )}
          </View>
        )}
      </>
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.screen, { paddingBottom: insets.bottom + 20 }]}>
      {renderContent()}
      {picker}
    </ScrollView>
  );
}

/** What each art of the card costs on TCGplayer. Those without a known price are left out. */
function MarketPrices({ cardNumber }: { cardNumber: string }) {
  const prices = usePrices();
  const artPrices = prices ? listArtPrices(prices, cardNumber) : [];
  if (!prices || artPrices.length === 0) return null;
  // Noon, as midnight in UTC is still the day before in America.
  const day = formatDate(new Date(`${prices.day}T12:00:00`).getTime());
  return (
    <View style={styles.prices}>
      <Text accessibilityRole="header" style={styles.title}>
        Market price
      </Text>
      <Text style={styles.day}>TCGplayer, {day}</Text>
      {artPrices.map(({ art, price }) => (
        <View key={art} accessible style={styles.fact}>
          <Text style={styles.version}>{fullNameOfArt(cardNumber, art)}</Text>
          <Text style={styles.text}>{formatPrice(price)}</Text>
        </View>
      ))}
    </View>
  );
}

/** How many copies are owned, and which collections and decks have the card in which arts. */
function OwnedCopies({ cardNumber }: { cardNumber: string }) {
  const { collections } = useCollections();
  const places = findPlaces(collections, cardNumber);
  const total = countOwned(collections, cardNumber).count;
  return (
    <View style={styles.owned}>
      <Text accessibilityRole="header" style={styles.title}>
        You have {total === 0 ? 'none' : total}
      </Text>
      {places.map((place) => (
        <PlaceRow key={place.collection.id} place={place} cardNumber={cardNumber} showArts />
      ))}
    </View>
  );
}

async function openWebsite(name: string, url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    showAlert(`Could not open ${name}`, 'Check that a web browser is installed.');
  }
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
    ['Native effects', findNativeKeywords(details).join(', ')],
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
  owned: { marginTop: 24 },
  fact: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2a3242',
  },
  label: { width: 130, color: '#b8c0cc', fontSize: 16 },
  value: { flex: 1, color: '#ffffff', fontSize: 16 },
  prices: { marginTop: 20 },
  day: { color: '#b8c0cc', fontSize: 14, marginTop: 4 },
  version: { flex: 1, color: '#b8c0cc', fontSize: 16, lineHeight: 23 },
  effect: { marginTop: 20, gap: 6 },
  links: { marginTop: 24, gap: 12 },
  title: { color: '#ffb545', fontSize: 16, fontWeight: '600' },
  text: { color: '#ffffff', fontSize: 16, lineHeight: 23 },
});
