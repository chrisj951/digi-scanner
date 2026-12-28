import { useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import type { Card } from '../cards/types.ts';
import type { Collection, CollectionChange } from '../collections/collection.ts';
import { Button } from './Button';
import { ScanRow } from './ScanRow';

type Props = {
  collection: Collection;
  header: ReactElement;
  onOpen: (card: Card) => void;
  onChange: (change: CollectionChange) => void;
};

/**
 * Lists every card of a collection in the order they were scanned, or inverted, with the top of
 * the physical stack first. Inverting only changes the view: cards keep their positions.
 */
export function StackList({ collection: { scans }, header, onOpen, onChange }: Props) {
  const [isInverted, setIsInverted] = useState(false);
  return (
    <FlatList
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
      renderItem={({ item: scan, index }) => (
        <ScanRow
          position={isInverted ? scans.length - index : index + 1}
          card={scan.card}
          onOpen={() => onOpen(scan.card)}
          onRemove={() => onChange({ type: 'removed', scanId: scan.id })}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 20 },
  header: { gap: 8, marginBottom: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerText: { flex: 1, color: '#b8c0cc', fontSize: 16 },
});
