import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { copyText } from '../collections/clipboard.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { exportCards, type ExportFormat } from '../collections/exportCards.ts';
import { Button } from '../components/Button';
import { formatCards } from '../components/formatCount.ts';
import { MissingCollection } from '../components/MissingCollection';

const FORMATS: { format: ExportFormat; title: string; use: string; copyLabel: string }[] = [
  {
    format: 'tcgplayer',
    title: 'TCGplayer',
    use: 'Paste it into Mass Entry, with Digimon Card Game selected.',
    copyLabel: 'Copy for TCGplayer',
  },
  {
    format: 'digimonCardIoDeck',
    title: 'digimoncard.io deck',
    use: 'Paste it into the import of the deck builder.',
    copyLabel: 'Copy as deck',
  },
  {
    format: 'digimonCardIoCollection',
    title: 'digimoncard.io collection',
    use: 'The collection page takes a file: paste it into one that ends in .csv and import that.',
    copyLabel: 'Copy as CSV',
  },
];

type Result = { format: ExportFormat; message: string; isProblem: boolean };

/** Copies a collection as a list for another website, or leads to an image of it. */
export function ExportScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections } = useCollections();
  const [result, setResult] = useState<Result | null>(null);
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;
  const cards = collection.scans.map(({ card }) => card);

  async function copy(format: ExportFormat) {
    const { text, cardCount, leftOut } = exportCards(cards, format);
    try {
      if (cardCount > 0) await copyText(text);
    } catch (error) {
      console.warn('Could not copy the cards', error);
      setResult({ format, message: 'Could not copy the cards.', isProblem: true });
      return;
    }
    const copied = cardCount > 0 ? `Copied ${formatCards(cardCount)}.` : 'Nothing was copied.';
    const missing = leftOut.map(({ name, number }) => `${name} (${number})`).join(', ');
    setResult({
      format,
      message: missing ? `${copied} Left out, as their set is not known: ${missing}` : copied,
      isProblem: missing !== '',
    });
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.text}>
        {collection.name}: {formatCards(cards.length)}. Exports count the copies of each card, so
        they don’t keep the order of the stack.
      </Text>
      <View style={styles.format}>
        <Text accessibilityRole="header" style={styles.heading}>
          Image
        </Text>
        <Text style={styles.text}>Shows each card once with its count, sorted like a deck.</Text>
        <Button
          label="Export as image"
          onPress={() => router.push(`/collection/${id}/image`)}
          disabled={cards.length === 0}
        />
      </View>
      {FORMATS.map(({ format, title, use, copyLabel }) => (
        <View key={format} style={styles.format}>
          <Text accessibilityRole="header" style={styles.heading}>
            {title}
          </Text>
          <Text style={styles.text}>{use}</Text>
          <Button
            label={copyLabel}
            onPress={() => void copy(format)}
            disabled={cards.length === 0}
          />
          {result?.format === format && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.text, result.isProblem && styles.error]}
            >
              {result.message}
            </Text>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 28 },
  format: { gap: 12 },
  heading: { color: '#ffffff', fontSize: 20, fontWeight: '600' },
  text: { color: '#b8c0cc', fontSize: 16 },
  error: { color: '#ff9a8a' },
});
