import { useMemo, useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { photoIdOf } from '../cards/cardPhoto.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import type { Collection, CollectionChange } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { RESTRICTIONS_DATE } from '../collections/copyLimits.ts';
import {
  DECK_SIZE,
  findRefusal,
  isValidDeck,
  MAX_DIGI_EGGS,
  readDeck,
  type Deck,
  type DeckEntry,
} from '../collections/deck.ts';
import { findCopySources, isOwned, type CopySource } from '../collections/ownership.ts';
import { Button } from './Button';
import { CardTile, useTileColumns } from './CardTile';
import { DeckRow } from './DeckRow';
import { FlyoutMenu, type Point } from './FlyoutMenu';
import { formatCardNumber } from './formatCardNumber.ts';
import { formatCards } from './formatCount.ts';
import { describeSources } from './formatOwnership.ts';
import { listFills } from './listFills.ts';
import { Notice } from './Notice';
import { useDestinationPicker } from './useDestinationPicker';
import { useSourcePicker } from './useSourcePicker';
import { useSupplierPicker } from './useSupplierPicker';

type Props = {
  collection: Collection;
  header: ReactElement;
  /** Shows a grid of images instead of rows of text. */
  showImages: boolean;
  onOpen: (card: Card, scanIds: number[]) => void;
  onChange: (change: CollectionChange) => void;
};

/** Lists each card of a deck once per art, sorted and with its number of copies. */
export function DeckList({ collection, header, showImages, onOpen, onChange }: Props) {
  const columns = useTileColumns();
  const catalogState = useCardCatalog();
  const catalog = catalogState.status === 'ready' ? catalogState.catalog : null;
  const { scans } = collection;
  // The rules depend on what kind of cards these are.
  const { deck, refusals } = useMemo(() => {
    if (!catalog) return { deck: null, refusals: null };
    const findDetails = (cardNumber: string) => catalog.findDetails(cardNumber);
    const read = readDeck({ scans }, findDetails);
    return {
      deck: read,
      refusals: new Map(
        read.entries.map(({ card }) => [card.number, findRefusal(read, card, findDetails)]),
      ),
    };
  }, [scans, catalog]);

  const { collections, takeOut, fill } = useCollections();
  const { askDestination, picker: destinationPicker } = useDestinationPicker();
  const { pickSource, picker } = useSourcePicker();
  const { pickSupplier, picker: supplierPicker } = useSupplierPicker(collection);
  const sources = useMemo(
    () => findCopySources(collections, collection),
    [collections, collection],
  );

  const canGetCards = [...sources.values()].some(
    ({ from }) => from === 'collection' || from === 'otherDeck',
  );

  function removeOne({ scanIds }: DeckEntry) {
    const isMissing = (scanId: number) => !isOwned(sources.get(scanId)!);
    // Copies without a card go first, as there is nothing to put away.
    const scanId = scanIds.findLast(isMissing) ?? scanIds.at(-1)!;
    const isAsked = askDestination({
      deckId: collection.id,
      scanIds: [scanId],
      onPick: (destination) => takeOut(collection.id, [scanId], destination),
    });
    if (!isAsked) onChange({ type: 'removed', scanId });
  }

  /** The card that was long pressed. */
  const [menu, setMenu] = useState<{ entry: DeckEntry; anchor: Point } | null>(null);

  return (
    <>
      <FlatList
        key={showImages ? `images-${columns}` : 'rows'} // The number of columns can't change.
        numColumns={showImages ? columns : 1}
        data={deck?.entries}
        keyExtractor={({ card }) => photoIdOf(card)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            {header}
            {deck && <DeckSummary deck={deck} sources={[...sources.values()]} />}
            {deck && canGetCards && (
              <Button label="Get missing cards" variant="secondary" onPress={pickSupplier} />
            )}
            {catalogState.status === 'loading' && <Notice message="Loading card list…" />}
            {catalogState.status === 'error' && (
              <Notice
                message="Could not download the card list. Check your connection."
                action={{ label: 'Try again', onPress: catalogState.retry }}
              />
            )}
          </View>
        }
        renderItem={({ item: entry }) => {
          const { card, count, scanIds, problem } = entry;
          const notes = describeSources(scanIds.map((scanId) => sources.get(scanId)!));
          const openMenu = (anchor: Point) => setMenu({ entry, anchor });
          return showImages ? (
            <CardTile
              card={card}
              caption={`${count}×`}
              accessibilityLabel={`Show ${count} of ${toTcgplayerName(card)}, ${[formatCardNumber(card), problem, ...notes].filter(Boolean).join(', ')}`}
              columns={columns}
              problem={problem}
              note={notes.join('\n')}
              onOpen={() => onOpen(card, scanIds)}
              onLongPress={openMenu}
            />
          ) : (
            <DeckRow
              card={card}
              count={count}
              problem={problem}
              notes={notes}
              canAdd={!refusals!.get(card.number)}
              onOpen={() => onOpen(card, scanIds)}
              onLongPress={openMenu}
              onAdd={() =>
                pickSource(collection.id, card, 1, ([planned]) =>
                  onChange({ type: 'scanned', ...planned }),
                )
              }
              onRemove={() => removeOne(entry)}
            />
          );
        }}
      />
      {picker}
      {supplierPicker}
      {destinationPicker}
      {menu && (
        <FlyoutMenu
          isOpen
          items={[
            ...listFills(collections, collection, menu.entry.scanIds, fill),
            {
              label: 'Set as primary picture',
              // The copy that is removed last, so that the picture stays as long as there is one.
              onPress: () => onChange({ type: 'primaryPicked', scanId: menu.entry.scanIds[0] }),
            },
            { label: 'Remove one copy', isDestructive: true, onPress: () => removeOne(menu.entry) },
          ]}
          anchor={menu.anchor}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}

function DeckSummary({ deck, sources }: { deck: Deck; sources: CopySource[] }) {
  const count = (from: CopySource['from']) =>
    sources.filter((source) => source.from === from).length;
  const inCollections = count('collection');
  const inOtherDecks = count('otherDeck');
  const unowned = count('unowned');
  const { entries, mainCount, digiEggCount, unknownCount } = deck;
  return (
    <View style={styles.summary}>
      <Text style={[styles.text, mainCount > DECK_SIZE && styles.wrong]}>
        Main deck: {mainCount} of {DECK_SIZE} cards
      </Text>
      <Text style={[styles.text, digiEggCount > MAX_DIGI_EGGS && styles.wrong]}>
        Digi-Eggs: {digiEggCount} of at most {MAX_DIGI_EGGS}
      </Text>
      <Text style={styles.text}>
        In this deck: {sources.filter(isOwned).length} of {formatCards(sources.length)}
      </Text>
      {inCollections > 0 && (
        <Text style={styles.text}>To take from collections: {formatCards(inCollections)}</Text>
      )}
      {inOtherDecks > 0 && (
        <Text style={styles.text}>In other decks: {formatCards(inOtherDecks)}</Text>
      )}
      {unowned > 0 && <Text style={styles.text}>Unowned: {formatCards(unowned)}</Text>}
      {entries.some(({ problem }) => problem) && (
        <Text style={[styles.text, styles.wrong]}>The cards in red are not allowed like this.</Text>
      )}
      {unknownCount > 0 && (
        <Text style={styles.text}>
          {formatCards(unknownCount)} without details, counted in the main deck. Refresh the card
          list in Settings.
        </Text>
      )}
      <Text style={styles.text}>
        {isValidDeck(deck) ? 'This deck is valid.' : 'This deck is not valid yet.'}
      </Text>
      <Text style={styles.text}>Bans and restrictions as of {RESTRICTIONS_DATE}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: 20 },
  header: { gap: 8, marginBottom: 8 },
  summary: { gap: 4 },
  text: { color: '#b8c0cc', fontSize: 16 },
  wrong: { color: '#ff9a8a' },
});
