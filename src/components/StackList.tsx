import type { ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import type { Card } from '../cards/types.ts';
import type { Collection, CollectionChange } from '../collections/collection.ts';
import { CardTile, useTileColumns } from './CardTile';
import { ScanRow } from './ScanRow';

type Props = {
  collection: Collection;
  header: ReactElement;
  /** Shows a grid of pictures instead of rows of text. */
  showPictures: boolean;
  /** Shows the top of the stack first. */
  isInverted: boolean;
  onOpen: (card: Card) => void;
  onChange: (change: CollectionChange) => void;
};

/**
 * Lists every card of a collection in the order they were scanned, or inverted, with the top of
 * the physical stack first. Inverting only changes the view: cards keep their positions.
 */
export function StackList({
  collection: { scans },
  header,
  showPictures,
  isInverted,
  onOpen,
  onChange,
}: Props) {
  const columns = useTileColumns();
  return (
    <FlatList
      key={showPictures ? `pictures-${columns}` : 'rows'} // The number of columns can't change.
      numColumns={showPictures ? columns : 1}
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
        return showPictures ? (
          <CardTile
            card={card}
            caption={String(position)}
            accessibilityLabel={`Show card ${position}, ${card.name}, ${card.number}`}
            columns={columns}
            onOpen={() => onOpen(card)}
          />
        ) : (
          <ScanRow
            position={position}
            card={card}
            onOpen={() => onOpen(card)}
            onRemove={() => onChange({ type: 'removed', scanId: id })}
          />
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 20 },
  header: { gap: 8, marginBottom: 8 },
  headerText: { color: '#b8c0cc', fontSize: 16 },
});
