import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import type { Card } from '../cards/types.ts';
import { preloadCardPhotos } from '../cards/preloadCardPhotos.ts';
import type { CollectionChange } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { ActionBar } from '../components/ActionBar';
import { Button } from '../components/Button';
import { DeckList } from '../components/DeckList';
import { formatCards, formatSize } from '../components/formatCount.ts';
import { HeaderButton } from '../components/HeaderButton';
import { HeaderMenu, type MenuItem } from '../components/HeaderMenu';
import { MissingCollection } from '../components/MissingCollection';
import { StackList } from '../components/StackList';

/** Shows a collection as the stack that it is, or as a deck. */
export function CollectionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change, remove } = useCollections();
  const collection = collections.find((other) => other.id === id);
  const [showPictures, setShowPictures] = useState(false);
  const [isInverted, setIsInverted] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Also loads the pictures of cards that are added while this screen is open.
  const allScans = collection?.scans;
  useEffect(() => {
    if (allScans) preloadCardPhotos(allScans.map(({ card }) => card.number));
  }, [allScans]);

  if (!collection) return <MissingCollection />;

  const { name, scans, isDeck = false } = collection;

  function confirmDelete() {
    const kind = isDeck ? 'deck' : 'collection';
    Alert.alert(`Delete ${name}?`, `This removes the ${kind} with ${formatCards(scans.length)}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          router.back();
          remove(id);
        },
      },
    ]);
  }

  const menuItems: MenuItem[] = [
    {
      label: showPictures ? 'Show list' : 'Show pictures',
      onPress: () => setShowPictures(!showPictures),
    },
    // Decks are sorted, so there is no order to invert.
    ...(isDeck ? [] : [{ label: 'Invert list', onPress: () => setIsInverted(!isInverted) }]),
    { label: 'Export', onPress: () => router.push(`/collection/${id}/export`) },
    { label: 'Rename', onPress: () => router.push(`/collection/${id}/rename`) },
    // Needs no confirmation, as it can be converted back without losing anything.
    {
      label: isDeck ? 'Convert to collection' : 'Convert to deck',
      onPress: () => change(id, { type: 'converted', isDeck: !isDeck }),
    },
    { label: 'Delete', isDestructive: true, onPress: confirmDelete },
  ];

  const listProps = {
    collection,
    header: <Text style={styles.size}>{formatSize(collection)}</Text>,
    showPictures,
    onOpen: (card: Card) => router.push(`/card/${encodeURIComponent(card.number)}`),
    onChange: (requested: CollectionChange) => change(id, requested),
  };
  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: name,
          headerRight: () => (
            <HeaderButton label="⋮" accessibilityLabel="Menu" onPress={() => setIsMenuOpen(true)} />
          ),
        }}
      />
      <HeaderMenu isOpen={isMenuOpen} items={menuItems} onClose={() => setIsMenuOpen(false)} />
      {isDeck ? <DeckList {...listProps} /> : <StackList {...listProps} isInverted={isInverted} />}
      <ActionBar>
        <Button
          label="Add by name"
          variant="secondary"
          onPress={() => router.push(`/collection/${id}/add`)}
        />
        <Button label="Scan cards" onPress={() => router.push(`/collection/${id}/scan`)} />
      </ActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  size: { color: '#b8c0cc', fontSize: 16 },
});
