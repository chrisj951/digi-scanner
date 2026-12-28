import { useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import type { Card } from '../cards/types.ts';
import type { Collection, CollectionChange } from '../collections/collection.ts';
import { Button } from './Button';
import { CardTile, useTileColumns } from './CardTile';
import { ScanRow } from './ScanRow';

type Props = {
  collection: Collection;
  header: ReactElement;
  /** Shows a grid of pictures instead of rows of text. */
  showPictures: boolean;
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
  onOpen,
  onChange,
}: Props) {
  const columns = useTileColumns();
  const [isInverted, setIsInverted] = useState(false);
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
          <View style={styles.headerRow}>
            <Text style={styles.headerText}>
              {isInverted ? 'Top of the stack first' : 'Bottom of the stack first'}
            </Text>
            <Button
              label="Invert list"
              variant="secondary"
              onPress={() => setIsInverted(!isInverted)}
            />
          </View>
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
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerText: { flex: 1, color: '#b8c0cc', fontSize: 16 },
});
