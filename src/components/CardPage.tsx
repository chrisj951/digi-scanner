import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import { loadCardPages } from '../cards/cardPagesStore.ts';
import { artOf } from '../cards/cardPhoto.ts';
import { findNativeKeywords } from '../cards/keywords.ts';
import { findTcgplayerArtName, tcgplayerUrl, toTcgplayerName } from '../cards/tcgplayer.ts';
import { metaDecksUrl, tournamentDecksUrl } from '../cards/tournamentDecks.ts';
import type { CardDetails, EffectKind } from '../cards/types.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { countOwned, findPlaces } from '../collections/ownership.ts';
import { showAlert } from '../platform/showAlert.ts';
import { listArtPrices } from '../prices/listArtPrices.ts';
import { usePrices } from '../prices/usePrices.ts';
import { Button } from './Button';
import { CardPhoto } from './CardPhoto';
import { formatCardNumber, fullNameOfArt } from './formatCardNumber.ts';
import { formatDate } from './formatDate.ts';
import { formatPrice } from './formatPrice.ts';
import { Notice } from './Notice';
import { PlaceRow } from './PlaceRow';

const EFFECT_TITLES: [EffectKind, string][] = [
  ['requirements', 'Special requirements'],
  ['main', 'Effect'],
  ['option', 'Option effect'],
  ['inherited', 'Inherited effect'],
  ['link', 'Link effect'],
  ['security', 'Security effect'],
  ['overflow', 'ACE overflow'],
];

type Props = ComponentProps<typeof CardPhoto> & {
  catalog: CardCatalog;
  /** Says more about the card, below its number. */
  note?: string;
  /** Shown below the image. */
  children?: ReactNode;
};

/** An image of one card and everything the card list knows about it, to put in a scroll view. */
export function CardPage({ catalog, card: shown, note, children, ...photoProps }: Props) {
  const { number } = shown;
  useEffect(() => void loadCardPages(), []);

  const card = catalog.findByNumber(number);
  const details = catalog.findDetails(number);
  const artName = findTcgplayerArtName(number, artOf(shown));
  const name = artName ?? (card && toTcgplayerName(card));
  // The name already says which art it is, so the number only needs its stars.
  const numbered = artName && shown.art ? { ...shown, art: undefined } : shown;
  const metaDecks = card && metaDecksUrl(card, details);
  return (
    <>
      <View style={styles.heading}>
        {name && (
          <Text accessibilityRole="header" style={styles.name}>
            {name}
          </Text>
        )}
        <Text style={styles.number}>{formatCardNumber(numbered)}</Text>
        {note && <Text style={styles.note}>{note}</Text>}
      </View>
      <CardPhoto card={shown} {...photoProps} />
      {children}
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
  heading: { marginBottom: 16 },
  name: { color: '#ffffff', fontSize: 22, fontWeight: '600' },
  number: { color: '#ffb545', fontSize: 16, marginTop: 4 },
  note: { color: '#8ec5ff', fontSize: 16, marginTop: 4 },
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
