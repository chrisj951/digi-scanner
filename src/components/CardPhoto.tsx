import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { findPhotoIds } from '../cards/cardArts.ts';
import { CARD_PHOTO_ASPECT_RATIO, cardPhotoUrl, photoIdOf } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';
import { formatCardNumber } from './formatCardNumber.ts';
import { StepButton } from './StepButton';

/**
 * An image of a card, loaded from the internet. Swiping goes to the other arts of the card, once
 * those are found. The buttons do the same, as a mouse can't swipe.
 */
export function CardPhoto({ card }: { card: Pick<Card, 'number' | 'stars'> }) {
  const { number } = card;
  const openedId = photoIdOf(card);
  const [foundIds, setFoundIds] = useState<string[]>([]);
  const [shownId, setShownId] = useState(openedId);
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const [width, setWidth] = useState(0);
  const pages = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    let isShown = true;
    void findPhotoIds(number).then((ids) => {
      if (isShown) setFoundIds(ids);
    });
    return () => {
      isShown = false;
    };
  }, [number]);

  const photoIds = foundIds.includes(openedId) ? foundIds : [...foundIds, openedId];
  const shownIndex = photoIds.indexOf(shownId);
  const scrollTo = (index: number, animated: boolean) =>
    pages.current?.scrollTo({ x: index * width, animated });

  const failure = (
    <Text style={styles.message}>
      No image to show. You may be offline, or there is none for this card yet.
    </Text>
  );
  if (photoIds.length === 1 && failedIds.includes(openedId)) return failure;

  function renderPhoto(photoId: string, index: number) {
    if (failedIds.includes(photoId)) return failure;
    // The others are loaded once they are a swipe away.
    if (Math.abs(index - shownIndex) > 1) return null;
    const name =
      photoId === openedId
        ? formatCardNumber(card)
        : `${number}, ${nameOfArt(index).toLowerCase()}`;
    return (
      <Image
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Image of ${name}`}
        source={{ uri: cardPhotoUrl(photoId) }}
        resizeMode="contain"
        onError={() => setFailedIds((ids) => [...ids, photoId])}
        style={styles.photo}
      />
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        ref={pages}
        testID="arts"
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        // Arts that are found later can come before the one on screen, which has to stay there.
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        onContentSizeChange={() => scrollTo(shownIndex, false)}
        onScroll={({ nativeEvent }) => {
          const index = Math.round(nativeEvent.contentOffset.x / width);
          setShownId(photoIds[index] ?? shownId);
        }}
        style={styles.pages}
      >
        {photoIds.map((photoId, index) => (
          <View key={photoId} style={[styles.page, { width }]}>
            {renderPhoto(photoId, index)}
          </View>
        ))}
      </ScrollView>
      {photoIds.length > 1 && (
        <View style={styles.controls}>
          <StepButton
            symbol="‹"
            label="Previous art"
            disabled={shownIndex === 0}
            onPress={() => scrollTo(shownIndex - 1, true)}
          />
          <Text accessibilityLiveRegion="polite" style={styles.art}>
            {nameOfArt(shownIndex)}
          </Text>
          <StepButton
            symbol="›"
            label="Next art"
            disabled={shownIndex === photoIds.length - 1}
            onPress={() => scrollTo(shownIndex + 1, true)}
          />
        </View>
      )}
    </View>
  );
}

function nameOfArt(index: number): string {
  return index === 0 ? 'Normal art' : `Alternate art ${index}`;
}

const styles = StyleSheet.create({
  container: { width: '100%', maxWidth: 430, alignSelf: 'center', marginBottom: 16, gap: 12 },
  // The background shows the card's place while the image loads.
  pages: {
    width: '100%',
    aspectRatio: CARD_PHOTO_ASPECT_RATIO,
    borderRadius: 16,
    backgroundColor: '#2a3242',
  },
  page: { height: '100%', justifyContent: 'center' },
  photo: { width: '100%', height: '100%', borderRadius: 16 },
  message: { color: '#b8c0cc', fontSize: 16, marginBottom: 16 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  art: { color: '#ffffff', fontSize: 16 },
});
