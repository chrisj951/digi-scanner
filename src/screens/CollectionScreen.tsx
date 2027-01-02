import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { photoIdOf } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';
import { preloadCardPhotos } from '../cards/preloadCardPhotos.ts';
import type { CollectionChange } from '../collections/collection.ts';
import { findUnowned, IN_DECKS_ID } from '../collections/ownership.ts';
import { useCollections } from '../collections/CollectionsProvider';
import {
  loadShowCollectionImages,
  loadShowDeckImages,
  saveShowCollectionImages,
  saveShowDeckImages,
} from '../collections/viewSettings.ts';
import { ActionBar } from '../components/ActionBar';
import { Button } from '../components/Button';
import { DeckIcon } from '../components/DeckIcon';
import { DeckList } from '../components/DeckList';
import { EstimatedValue } from '../components/EstimatedValue';
import { FlyoutMenu, type MenuItem } from '../components/FlyoutMenu';
import { formatCards } from '../components/formatCount.ts';
import { HeaderButton } from '../components/HeaderButton';
import { MissingCollection } from '../components/MissingCollection';
import { MoveDialog } from '../components/MoveDialog';
import { StackList } from '../components/StackList';
import { useBackAction } from '../components/useBackAction.ts';
import { useCollectionActions } from '../components/useCollectionActions.ts';
import { isWindowsApp } from '../platform/isWindowsApp.ts';

/** Shows a collection as the stack that it is, or as a deck. */
export function CollectionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, arrangement, findShown, change } = useCollections();
  const { menuItemsFor, dialog } = useCollectionActions();
  const collection = findShown(id);
  const [showCollectionImages, setShowCollectionImages] = useState(loadShowCollectionImages);
  const [showDeckImages, setShowDeckImages] = useState(loadShowDeckImages);
  const [isInverted, setIsInverted] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  /** The cards that are selected to move them, or null while none are being selected. */
  const [selectedIds, setSelectedIds] = useState<Set<number> | null>(null);
  /** The cards for which to ask where they go. */
  const [movingIds, setMovingIds] = useState<number[] | null>(null);
  const stopSelecting = useCallback(() => setSelectedIds(null), []);
  useBackAction(selectedIds !== null, stopSelecting);

  // Also loads the images of cards that are added while this screen is open.
  const allScans = collection?.scans;
  useEffect(() => {
    if (allScans) preloadCardPhotos(allScans.map(({ card }) => photoIdOf(card)));
  }, [allScans]);

  const hasUnowned = useMemo(
    () => !!collection && findUnowned(collections, collection).length > 0,
    [collections, collection],
  );

  if (!collection) return <MissingCollection />;

  const { name, scans, isDeck = false } = collection;
  const isInDecks = id === IN_DECKS_ID;
  const moveTargets =
    isDeck || isInDecks
      ? []
      : arrangement.stacks.filter((stack) => !stack.isDeck && stack.id !== id);
  const canMove = moveTargets.length > 0;
  const toggleSelected = (scanId: number) => {
    const toggled = new Set(selectedIds);
    if (!toggled.delete(scanId)) toggled.add(scanId);
    setSelectedIds(toggled);
  };
  const showImages = isDeck ? showDeckImages : showCollectionImages;

  const toggleImages = () => {
    if (isDeck) {
      setShowDeckImages(!showImages);
      saveShowDeckImages(!showImages);
    } else {
      setShowCollectionImages(!showImages);
      saveShowCollectionImages(!showImages);
    }
  };

  const viewItems: MenuItem[] = [
    { label: showImages ? 'Show list' : 'Show images', onPress: toggleImages },
    // Decks are sorted, so there is no order to invert.
    ...(isDeck || isInDecks
      ? []
      : [{ label: 'Invert list', onPress: () => setIsInverted(!isInverted) }]),
  ];
  const menuItems: MenuItem[] = [
    ...viewItems,
    ...(canMove && scans.length > 0
      ? [{ label: 'Move cards', onPress: () => setSelectedIds(new Set()) }]
      : []),
    ...(hasUnowned
      ? [{ label: 'Unowned cards', onPress: () => router.push(`/collection/${id}/unowned`) }]
      : []),
    ...menuItemsFor(collection, () => router.back()),
  ];

  const size = <Text style={styles.size}>{formatCards(scans.length)}</Text>;
  const listProps = {
    collection,
    header: (
      <>
        {isDeck ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityHint="Changes the color of the deck box"
            onPress={() => router.push(`/collection/${id}/color`)}
            style={styles.deckBox}
          >
            <DeckIcon deck={collection} />
            {size}
          </TouchableOpacity>
        ) : (
          size
        )}
        <EstimatedValue
          collection={collection}
          onShowUnpriced={() => router.push(`/collection/${id}/unpriced`)}
        />
      </>
    ),
    showImages,
    // Decks list copies with the same art as one, so they open several scans.
    onOpen: (card: Card, scanIds: number[]) =>
      router.push({
        pathname: '/card/[number]',
        params: { number: card.number, collectionId: id, scanIds: scanIds.join() },
      }),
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
      <FlyoutMenu
        isOpen={isMenuOpen}
        items={selectedIds ? viewItems : menuItems}
        onClose={() => setIsMenuOpen(false)}
      />
      {dialog}
      {movingIds && (
        <MoveDialog
          from={collection}
          scanIds={movingIds}
          targets={moveTargets}
          onMoved={stopSelecting}
          onClose={() => setMovingIds(null)}
        />
      )}
      {isDeck ? (
        <DeckList {...listProps} />
      ) : (
        <StackList
          {...listProps}
          isInverted={isInverted}
          deckNames={isInDecks ? arrangement.deckNames : undefined}
          onMove={canMove ? (scanId) => setMovingIds([scanId]) : undefined}
          selectedIds={selectedIds}
          onToggle={toggleSelected}
        />
      )}
      {selectedIds && (
        <ActionBar>
          <Button label="Cancel" variant="secondary" onPress={stopSelecting} />
          <Button
            label={`Move ${formatCards(selectedIds.size)}`}
            disabled={selectedIds.size === 0}
            onPress={() => setMovingIds([...selectedIds])}
          />
        </ActionBar>
      )}
      {!isInDecks && !selectedIds && (
        <ActionBar>
          <Button
            label="Add by name"
            variant="secondary"
            onPress={() => router.push(`/collection/${id}/add`)}
          />
          {!isWindowsApp && (
            <Button label="Scan cards" onPress={() => router.push(`/collection/${id}/scan`)} />
          )}
        </ActionBar>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // Tall enough to tap, and only as wide as its content.
  deckBox: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    minHeight: 48,
  },
  size: { color: '#b8c0cc', fontSize: 16 },
});
