import { useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { nameDeckColor } from '../collections/deckColors.ts';
import { diffCards } from '../collections/diffCards.ts';
import { CardSummary } from '../components/CardSummary';
import { formatCardNumber } from '../components/formatCardNumber.ts';
import { formatCards } from '../components/formatCount.ts';
import { MissingCollection } from '../components/MissingCollection';
import { useDrive } from '../drive/DriveProvider';

const cardsOf = ({ scans }: Collection) => scans.map(({ card }) => card);

/** Shows how a collection on this phone differs from its copy on Google Drive. */
export function DiffScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections } = useCollections();
  const { files, activity, failure, read } = useDrive();
  const [onDrive, setOnDrive] = useState<Collection | null>(null);

  const local = collections.find((collection) => collection.id === id);
  const file = files?.find(({ collectionId }) => collectionId === id);

  const download = useEffectEvent(() => {
    if (file) void read(file, setOnDrive);
  });
  // The file may be saved again while this is open.
  useEffect(() => download(), [file?.savedAt]);

  if (!local || !file) return <MissingCollection />;
  if (!onDrive) {
    return (
      <View style={styles.content}>
        <Text style={failure ? styles.error : styles.text}>{failure ?? activity}</Text>
      </View>
    );
  }

  const differences = diffCards(cardsOf(local), cardsOf(onDrive));
  const onPhoneOnly = differences.filter(({ side }) => side === 'left').length;
  const isRenamed = local.name !== onDrive.name;
  const isConverted = Boolean(local.isDeck) !== Boolean(onDrive.isDeck);
  const isRecolored = local.isDeck && onDrive.isDeck && local.deckColor !== onDrive.deckColor;
  const isPlannedOtherwise =
    differences.length === 0 &&
    local.scans.some((scan, index) => {
      const other = onDrive.scans[index];
      const fields = ['plannedAt', 'takenFromId', 'isMissing', 'heldArt'] as const;
      return fields.some((field) => scan[field] !== other[field]);
    });
  return (
    <FlatList
      data={differences}
      keyExtractor={({ side, position }) => `${side}-${position}`}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.name}>{local.name}</Text>
          {isRenamed && <Text style={styles.text}>Name on Drive: {onDrive.name}</Text>}
          {isConverted && (
            <Text style={styles.text}>
              On Drive, this is a {onDrive.isDeck ? 'deck' : 'collection'}.
            </Text>
          )}
          {isRecolored && (
            <Text style={styles.text}>
              Deck box color on Drive:{' '}
              {onDrive.deckColor ? nameDeckColor(onDrive.deckColor) : 'automatic'}
            </Text>
          )}
          {isPlannedOtherwise && (
            <Text style={styles.text}>
              On Drive, the cards of the deck are from other collections, or were added in another
              way.
            </Text>
          )}
          {differences.length > 0 && (
            <>
              <Text style={styles.phone}>+ Only on this phone: {formatCards(onPhoneOnly)}</Text>
              <Text style={styles.drive}>
                − Only on Drive: {formatCards(differences.length - onPhoneOnly)}
              </Text>
              <Text style={styles.text}>
                Numbers are places in the stack, from the bottom. A card that moved is listed twice.
              </Text>
            </>
          )}
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.text}>
          {isRenamed || isConverted || isRecolored || isPlannedOtherwise
            ? 'The cards are the same, in the same order.'
            : 'There are no differences.'}
        </Text>
      }
      renderItem={({ item: { side, position, card } }) => {
        const isOnPhone = side === 'left';
        const color = isOnPhone ? styles.phone : styles.drive;
        return (
          <View
            accessible
            accessibilityLabel={`Only on ${isOnPhone ? 'this phone' : 'Drive'}: card ${position}, ${toTcgplayerName(card)}, ${formatCardNumber(card)}`}
            style={styles.row}
          >
            <Text style={[color, styles.position]}>
              {isOnPhone ? '+' : '−'} {position}
            </Text>
            <View style={styles.details}>
              <CardSummary card={card} number={formatCardNumber(card)} />
            </View>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 20 },
  header: { gap: 4, marginBottom: 12 },
  text: { color: '#b8c0cc', fontSize: 16 },
  error: { color: '#ff9a8a', fontSize: 16 },
  phone: { color: '#7fd99a', fontSize: 16 },
  drive: { color: '#ff9a8a', fontSize: 16 },
  name: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  position: { minWidth: 56, fontSize: 18, fontVariant: ['tabular-nums'] },
  details: { flex: 1 },
});
