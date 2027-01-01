import { Tabs, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, SectionList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { photoIdOf } from '../cards/cardPhoto.ts';
import { preloadCardPhotos } from '../cards/preloadCardPhotos.ts';
import { useCardCatalog } from '../cards/useCardCatalog.ts';
import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Collection } from '../collections/collection.ts';
import { findPrimaryCard } from '../collections/primaryCard.ts';
import { IN_DECKS_ID, searchOwned } from '../collections/ownership.ts';
import { searchCollections } from '../collections/searchCollections.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { loadShowPictures } from '../collections/viewSettings.ts';
import { ActionBar } from '../components/ActionBar';
import { Button } from '../components/Button';
import { CardSummary } from '../components/CardSummary';
import { DeckIcon } from '../components/DeckIcon';
import { FlyoutMenu, type Point } from '../components/FlyoutMenu';
import { formatCards } from '../components/formatCount.ts';
import { HeaderButton } from '../components/HeaderButton';
import { ListRow } from '../components/ListRow';
import { Notice } from '../components/Notice';
import { PlaceRow } from '../components/PlaceRow';
import { SwipeToDelete } from '../components/SwipeToDelete';
import { TextField } from '../components/TextField';
import { useBackAction } from '../components/useBackAction.ts';
import { useCollectionActions } from '../components/useCollectionActions.ts';
import { useDrive } from '../drive/DriveProvider';
import { isWindowsApp } from '../platform/isWindowsApp.ts';

/** About as many cards as the Cards tab shows at first on a phone. */
const PREPARED_CARDS = 12;

/** Loads the card list and the first images of the Cards tab, so that it opens without a wait. */
function usePreparedCardsTab() {
  const catalogState = useCardCatalog();
  const catalog = catalogState.status === 'ready' ? catalogState.catalog : null;
  useEffect(() => {
    if (!catalog) return;
    const newest = catalog.findAll(() => true).slice(0, PREPARED_CARDS);
    preloadCardPhotos(newest.map(photoIdOf));
  }, [catalog]);
}

/** Lists all collections, whose cards are the owned ones. */
export function CollectionsScreen() {
  usePreparedCardsTab();
  return <CollectionBrowser isDecks={false} />;
}

/** Lists all decks, which may have cards that are not owned. */
export function DecksScreen() {
  return <CollectionBrowser isDecks />;
}

type Props = { isDecks: boolean };

/** The decks, or the collections, where the first one has the cards that are in decks. */
function useShownCollections(isDecks: boolean): Collection[] {
  const { stacks, inDecks } = useCollections().arrangement;
  const shown = stacks.filter(({ isDeck = false }) => isDeck === isDecks);
  return inDecks && !isDecks ? [inDecks, ...shown] : shown;
}

/**
 * Lists collections or decks. Searching collections finds all owned cards, also those in decks, and
 * searching decks finds all cards in them.
 */
function CollectionBrowser({ isDecks }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const isSearching = query.trim() !== '';
  const clearSearch = useCallback(() => setQuery(''), []);
  useBackAction(isSearching, clearSearch);

  return (
    <View style={styles.screen}>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <HeaderButton label="Settings" onPress={() => router.push('/settings')} />
          ),
        }}
      />
      <View style={styles.search}>
        <TextField
          accessibilityLabel={isDecks ? 'Search cards in decks' : 'Search cards'}
          placeholder="Search by card name or number"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
        />
      </View>
      {isSearching ? (
        <SearchResults query={query} isDecks={isDecks} />
      ) : (
        <CollectionList isDecks={isDecks} />
      )}
    </View>
  );
}

function CollectionList({ isDecks }: Props) {
  const router = useRouter();
  const collections = useShownCollections(isDecks);
  const kind = isDecks ? 'deck' : 'collection';
  const { problem } = useDrive();
  const catalogState = useCardCatalog();
  const { menuItemsFor, confirmDelete, dialog } = useCollectionActions();
  const [menu, setMenu] = useState<{ collection: Collection; anchor: Point } | null>(null);
  const [showPictures, setShowPictures] = useState(loadShowPictures);
  // This screen stays open below the settings, where it can change.
  useFocusEffect(useCallback(() => setShowPictures(loadShowPictures()), []));

  function primaryCardOf(collection: Collection) {
    // The default of a deck depends on what kind of cards these are, so it would change.
    const isUndecided = collection.isDeck && catalogState.status === 'loading';
    if (isUndecided) return null;
    return findPrimaryCard(collection, (cardNumber) =>
      catalogState.status === 'ready' ? catalogState.catalog.findDetails(cardNumber) : undefined,
    );
  }

  return (
    <>
      {problem && (
        <View style={styles.notice}>
          <Notice
            message={problem}
            action={{ label: 'Open Google Drive', onPress: () => router.push('/drive') }}
          />
        </View>
      )}
      <FlatList
        data={collections}
        keyExtractor={({ id }) => id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No {kind}s yet. Create one to start{' '}
            {isDecks || isWindowsApp ? 'adding cards' : 'scanning'}.
          </Text>
        }
        renderItem={({ item: collection }) => {
          const row = (
            <ListRow
              title={collection.name}
              detail={formatCards(collection.scans.length)}
              icon={collection.isDeck && <DeckIcon deck={collection} />}
              card={showPictures ? primaryCardOf(collection) : undefined}
              onPress={() => router.push(`/collection/${collection.id}`)}
              onLongPress={(anchor) => setMenu({ collection, anchor })}
            />
          );
          if (collection.id === IN_DECKS_ID) return row;
          return (
            <SwipeToDelete
              testID={`swipe-${collection.id}`}
              onSwipe={() => confirmDelete(collection)}
            >
              {row}
            </SwipeToDelete>
          );
        }}
      />
      {dialog}
      {menu && (
        <FlyoutMenu
          isOpen
          items={menuItemsFor(menu.collection)}
          anchor={menu.anchor}
          onClose={() => setMenu(null)}
        />
      )}
      <ActionBar isAboveTabs>
        <Button
          label="Import"
          variant="secondary"
          onPress={() => router.push({ pathname: '/import', params: { kind } })}
        />
        <Button
          label={`New ${kind}`}
          onPress={() => router.push({ pathname: '/new', params: { kind } })}
        />
      </ActionBar>
    </>
  );
}

function SearchResults({ query, isDecks }: Props & { query: string }) {
  const router = useRouter();
  const { collections } = useCollections();
  const decks = useShownCollections(true);
  const results = isDecks ? searchCollections(decks, query) : searchOwned(collections, query);
  const sections = results.map(({ card, places }) => ({
    card,
    data: places,
  }));
  return (
    <SectionList
      sections={sections}
      keyExtractor={({ collection }) => collection.id}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      stickySectionHeadersEnabled={false}
      ListEmptyComponent={
        <Text style={styles.empty}>
          {isDecks ? 'No matching card in any of your decks.' : 'You have no matching card.'}
        </Text>
      }
      renderSectionHeader={({ section: { card } }) => (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Show ${toTcgplayerName(card)}, ${card.number}`}
          onPress={() => router.push(`/card/${encodeURIComponent(card.number)}`)}
          style={styles.card}
        >
          <CardSummary card={card} number={card.number} />
        </TouchableOpacity>
      )}
      renderItem={({ item: place, section: { card } }) => (
        <PlaceRow place={place} cardNumber={card.number} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  search: { paddingHorizontal: 20, paddingTop: 12 },
  notice: { paddingHorizontal: 20, paddingVertical: 16 },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  empty: { color: '#b8c0cc', fontSize: 16, marginTop: 24 },
  card: { marginTop: 24 },
});
