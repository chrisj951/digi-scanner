import { useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import type { Collection, CollectionChange } from '../collections/collection.ts';
import { CardTile, useTileColumns } from './CardTile';
import { FlyoutMenu, type MenuItem, type Point } from './FlyoutMenu';
import { formatCardNumber } from './formatCardNumber.ts';
import { describeDeck } from './formatOwnership.ts';
import { ScanRow } from './ScanRow';

type Props = {
  collection: Collection;
  header: ReactElement;
  /** Shows a grid of images instead of rows of text. */
  showImages: boolean;
  /** Shows the top of the stack first. */
  isInverted: boolean;
  onOpen: (card: Card, scanIds: number[]) => void;
  /** The name of the deck each card is in, by its scan. Such cards can't be changed here. */
  deckNames?: Map<number, string>;
  onChange: (change: CollectionChange) => void;
  /** Moves a card to another collection. Missing if there is none. */
  onMove?: (scanId: number) => void;
  /** The scans that are selected, while cards are being selected. Pressing one then toggles it. */
  selectedIds: Set<number> | null;
  onToggle: (scanId: number) => void;
};

/**
 * Lists every card of a collection in the order they were scanned, or inverted, with the top of
 * the physical stack first. Inverting only changes the view: cards keep their positions.
 */
export function StackList({
  collection: { scans },
  header,
  showImages,
  isInverted,
  onOpen,
  deckNames,
  onChange,
  onMove,
  selectedIds,
  onToggle,
}: Props) {
  const columns = useTileColumns();
  /** The card that was long pressed. */
  const [menu, setMenu] = useState<{ scanId: number; position: number; anchor: Point } | null>(
    null,
  );
  const remove = (scanId: number) => onChange({ type: 'removed', scanId });
  const canChange = !deckNames && !selectedIds;

  function listMenuItems({ scanId, position }: { scanId: number; position: number }): MenuItem[] {
    return [
      {
        label: 'Set as primary picture',
        onPress: () => onChange({ type: 'primaryPicked', scanId }),
      },
      ...(onMove ? [{ label: `Move card ${position}`, onPress: () => onMove(scanId) }] : []),
      {
        label: `Remove card ${position}`,
        isDestructive: true,
        onPress: () => remove(scanId),
      },
    ];
  }

  return (
    <>
      <FlatList
        key={showImages ? `images-${columns}` : 'rows'} // The number of columns can't change.
        numColumns={showImages ? columns : 1}
        data={isInverted ? [...scans].reverse() : scans}
        keyExtractor={(scan) => String(scan.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            {header}
            {selectedIds && (
              <Text style={styles.headerText}>
                Tap the cards to move. Cards that are in decks stay there, and are not listed here.
              </Text>
            )}
            <Text style={styles.headerText}>
              {deckNames
                ? 'Your cards that are in decks. Remove one from its deck to put it in a collection.'
                : isInverted
                  ? 'Top of the stack first'
                  : 'Bottom of the stack first'}
            </Text>
          </View>
        }
        renderItem={({ item: { id, card }, index }) => {
          const position = isInverted ? scans.length - index : index + 1;
          const deckName = deckNames?.get(id);
          const note = deckName && describeDeck(deckName);
          const isSelected = selectedIds?.has(id);
          const press = () => (selectedIds ? onToggle(id) : onOpen(card, [id]));
          const openMenu = (anchor: Point) => setMenu({ scanId: id, position, anchor });
          return showImages ? (
            <CardTile
              card={card}
              caption={String(position)}
              note={note}
              accessibilityLabel={`${selectedIds ? 'Select' : 'Show'} card ${position}, ${toTcgplayerName(card)}, ${formatCardNumber(card)}${note ? `, ${note}` : ''}`}
              columns={columns}
              isSelected={isSelected}
              onOpen={press}
              onLongPress={canChange ? openMenu : undefined}
            />
          ) : (
            <ScanRow
              position={position}
              card={card}
              note={note}
              isSelected={isSelected}
              onOpen={press}
              onLongPress={canChange ? openMenu : undefined}
              onRemove={canChange ? () => remove(id) : undefined}
            />
          );
        }}
      />
      {menu && (
        <FlyoutMenu
          isOpen
          items={listMenuItems(menu)}
          anchor={menu.anchor}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: 20 },
  header: { gap: 8, marginBottom: 8 },
  headerText: { color: '#b8c0cc', fontSize: 16 },
});
