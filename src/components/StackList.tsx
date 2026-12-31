import { useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Card } from '../cards/types.ts';
import type { Collection, CollectionChange } from '../collections/collection.ts';
import { CardTile, useTileColumns } from './CardTile';
import { FlyoutMenu, type Point } from './FlyoutMenu';
import { formatCardNumber } from './formatCardNumber.ts';
import { ScanRow } from './ScanRow';

type Props = {
  collection: Collection;
  header: ReactElement;
  /** Shows a grid of images instead of rows of text. */
  showImages: boolean;
  /** Shows the top of the stack first. */
  isInverted: boolean;
  onOpen: (card: Card, scanIds: number[]) => void;
  onChange: (change: CollectionChange) => void;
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
  onChange,
}: Props) {
  const columns = useTileColumns();
  /** The card that was long pressed, as tiles have no button to remove it. */
  const [menu, setMenu] = useState<{ scanId: number; position: number; anchor: Point } | null>(
    null,
  );
  const remove = (scanId: number) => onChange({ type: 'removed', scanId });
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
            <Text style={styles.headerText}>
              {isInverted ? 'Top of the stack first' : 'Bottom of the stack first'}
            </Text>
          </View>
        }
        renderItem={({ item: { id, card }, index }) => {
          const position = isInverted ? scans.length - index : index + 1;
          return showImages ? (
            <CardTile
              card={card}
              caption={String(position)}
              accessibilityLabel={`Show card ${position}, ${toTcgplayerName(card)}, ${formatCardNumber(card)}`}
              columns={columns}
              onOpen={() => onOpen(card, [id])}
              onLongPress={(anchor) => setMenu({ scanId: id, position, anchor })}
            />
          ) : (
            <ScanRow
              position={position}
              card={card}
              onOpen={() => onOpen(card, [id])}
              onRemove={() => remove(id)}
            />
          );
        }}
      />
      {menu && (
        <FlyoutMenu
          isOpen
          items={[
            {
              label: `Remove card ${menu.position}`,
              isDestructive: true,
              onPress: () => remove(menu.scanId),
            },
          ]}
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
