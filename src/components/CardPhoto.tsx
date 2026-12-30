import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { findArts } from '../cards/cardArts.ts';
import { artOf, artPhotoId, CARD_PHOTO_ASPECT_RATIO, cardPhotoUrl } from '../cards/cardPhoto.ts';
import type { Card } from '../cards/types.ts';
import { Button } from './Button';
import { formatCardNumber, nameOfArt } from './formatCardNumber.ts';
import { StepButton } from './StepButton';

type Props = {
  card: Pick<Card, 'number' | 'stars' | 'art'>;
  /** Lets the user pick the art on screen for the card. */
  swap?: { label: string; isUsed: (art: number) => boolean; onSwap: (art: number) => void };
};

/**
 * An image of a card, loaded from the internet. Swiping goes to the other arts of the card, once
 * those are found. The buttons do the same, as a mouse can't swipe.
 */
export function CardPhoto({ card, swap }: Props) {
  const { number } = card;
  const cardArt = artOf(card);
  const [foundArts, setFoundArts] = useState<number[]>([]);
  const [shownArt, setShownArt] = useState(cardArt);
  const [failedArts, setFailedArts] = useState<number[]>([]);
  const [width, setWidth] = useState(0);
  const pages = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    let isShown = true;
    void findArts(number).then((arts) => {
      if (isShown) setFoundArts(arts);
    });
    return () => {
      isShown = false;
    };
  }, [number]);

  // The card's own art may not be found, such as when offline.
  const arts = [...new Set([...foundArts, cardArt])].sort((a, b) => a - b);
  const shownIndex = arts.indexOf(shownArt);
  const scrollTo = (index: number, animated: boolean) =>
    pages.current?.scrollTo({ x: index * width, animated });

  const failure = (
    <Text style={styles.message}>
      No image to show. You may be offline, or there is none for this card yet.
    </Text>
  );
  if (arts.length === 1 && failedArts.includes(cardArt)) return failure;

  function renderPhoto(art: number, index: number) {
    if (failedArts.includes(art)) return failure;
    // The others are loaded once they are a swipe away.
    if (Math.abs(index - shownIndex) > 1) return null;
    const name =
      art === cardArt ? formatCardNumber(card) : `${number}, ${nameOfArt(art).toLowerCase()}`;
    return (
      <Image
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Image of ${name}`}
        source={{ uri: cardPhotoUrl(artPhotoId(number, art)) }}
        resizeMode="contain"
        onError={() => setFailedArts((failed) => [...failed, art])}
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
          setShownArt(arts[index] ?? shownArt);
        }}
        style={styles.pages}
      >
        {arts.map((art, index) => (
          <View key={art} style={[styles.page, { width }]}>
            {renderPhoto(art, index)}
          </View>
        ))}
      </ScrollView>
      {arts.length > 1 && (
        <View style={styles.controls}>
          <StepButton
            symbol="‹"
            label="Previous art"
            disabled={shownIndex === 0}
            onPress={() => scrollTo(shownIndex - 1, true)}
          />
          <Text accessibilityLiveRegion="polite" style={styles.art}>
            {nameOfArt(shownArt)}
          </Text>
          <StepButton
            symbol="›"
            label="Next art"
            disabled={shownIndex === arts.length - 1}
            onPress={() => scrollTo(shownIndex + 1, true)}
          />
        </View>
      )}
      {swap && arts.length > 1 && (
        // Stays in place when there is nothing to swap, so that swiping doesn't move the text below.
        <Button
          label={swap.label}
          variant="secondary"
          disabled={swap.isUsed(shownArt)}
          onPress={() => swap.onSwap(shownArt)}
        />
      )}
    </View>
  );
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
