import { Tabs, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, SectionList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { Collection } from '../collections/collection.ts';
import { searchCollections } from '../collections/searchCollections.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { ActionBar } from '../components/ActionBar';
import { Button } from '../components/Button';
import { FlyoutMenu, type Point } from '../components/FlyoutMenu';
import { formatSize } from '../components/formatCount.ts';
import { HeaderButton } from '../components/HeaderButton';
import { ListRow } from '../components/ListRow';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { useCollectionActions } from '../components/useCollectionActions.ts';
import { useDrive } from '../drive/DriveProvider';
import { isWindowsApp } from '../platform/isWindowsApp.ts';

/** Lists all collections, or while searching, which of them contain a card. */
export function CollectionsScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const isSearching = query.trim() !== '';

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
          accessibilityLabel="Search cards"
          placeholder="Search by card name or number"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
        />
      </View>
      {isSearching ? <SearchResults query={query} /> : <CollectionList />}
    </View>
  );
}

function CollectionList() {
  const router = useRouter();
  const { collections } = useCollections();
  const { problem } = useDrive();
  const actionsFor = useCollectionActions();
  const [menu, setMenu] = useState<{ collection: Collection; anchor: Point } | null>(null);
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
            No collections yet. Create one to start {isWindowsApp ? 'adding cards' : 'scanning'}.
          </Text>
        }
        renderItem={({ item: collection }) => (
          <ListRow
            title={collection.name}
            detail={formatSize(collection)}
            onPress={() => router.push(`/collection/${collection.id}`)}
            onLongPress={(anchor) => setMenu({ collection, anchor })}
          />
        )}
      />
      {menu && (
        <FlyoutMenu
          isOpen
          items={actionsFor(menu.collection)}
          anchor={menu.anchor}
          onClose={() => setMenu(null)}
        />
      )}
      <ActionBar isAboveTabs>
        <Button label="Import" variant="secondary" onPress={() => router.push('/import')} />
        <Button label="New collection" onPress={() => router.push('/new')} />
      </ActionBar>
    </>
  );
}

function SearchResults({ query }: { query: string }) {
  const router = useRouter();
  const { collections } = useCollections();
  const sections = searchCollections(collections, query).map(({ card, places }) => ({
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
        <Text style={styles.empty}>No matching card in any of your collections.</Text>
      }
      renderSectionHeader={({ section: { card } }) => (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Show ${card.name}, ${card.number}`}
          onPress={() => router.push(`/card/${encodeURIComponent(card.number)}`)}
          style={styles.card}
        >
          <Text style={styles.cardName}>{card.name}</Text>
          <Text style={styles.cardNumber}>{card.number}</Text>
        </TouchableOpacity>
      )}
      renderItem={({ item: { collection, count }, section: { card } }) => (
        <ListRow
          title={collection.name}
          detail={`${count}×`}
          onPress={() =>
            // The place of a card means nothing in a deck.
            router.push(
              collection.isDeck
                ? `/collection/${collection.id}`
                : `/collection/${collection.id}/card/${encodeURIComponent(card.number)}`,
            )
          }
        />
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
  cardName: { color: '#ffffff', fontSize: 20, fontWeight: '600' },
  cardNumber: { color: '#ffb545', fontSize: 15, marginTop: 2 },
});
