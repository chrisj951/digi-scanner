import { useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { artOf, artPhotoId, CARD_PHOTO_ASPECT_RATIO } from '../cards/cardPhoto.ts';
import { cardPhotoUrls } from '../cards/photoSources.ts';
import { findLoadedPhoto } from '../cards/preloadCardPhotos.ts';
import type { Card } from '../cards/types.ts';
import { useCardArts } from '../cards/useCardArts.ts';
import { Button } from './Button';
import { formatCardNumber, nameOfArt } from './formatCardNumber.ts';
import { StepButton } from './StepButton';

type Props = {
  card: Pick<Card, 'number' | 'stars' | 'art'>;
  /** Lets the user pick the art on screen for the card. */
  swap?: { label: string; onSwap: (art: number) => void };
};

/**
 * An image of a card, loaded from the internet. Swiping goes to the other arts of the card, once
 * those are found. The buttons do the same, as a mouse can't swipe. They are always there, so that
 * finding arts doesn't move what is below them.
 */
export function CardPhoto({ card, swap }: Props) {
  const { number } = card;
  const cardArt = artOf(card);
  const { arts, isLoading } = useCardArts(card);
  const [shownArt, setShownArt] = useState(cardArt);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const [width, setWidth] = useState(0);
  const pages = useRef<ScrollViewInstance>(null);

  const shownIndex = arts.indexOf(shownArt);
  const scrollTo = (index: number, animated: boolean) =>
    pages.current?.scrollTo({ x: index * width, animated });

  const failure = (
    <Text style={styles.message}>
      No image to show. You may be offline, or there is none for this card yet.
    </Text>
  );

  function renderPhoto(art: number, index: number) {
    const photoId = artPhotoId(number, art);
    const loadedUrl = findLoadedPhoto(photoId)?.url;
    // Better sources that don't have the image were already tried for the loaded one.
    const urls = loadedUrl ? [loadedUrl, ...cardPhotoUrls(photoId)] : cardPhotoUrls(photoId);
    const url = urls.find((url) => !failedUrls.includes(url));
    // Some sources are only asked while looking for the arts.
    if (!url) return isLoading ? null : failure;
    // The others are loaded once they are a swipe away.
    if (Math.abs(index - shownIndex) > 1) return null;
    const name =
      art === cardArt ? formatCardNumber(card) : `${number}, ${nameOfArt(art).toLowerCase()}`;
    return (
      <Image
        key={url}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Image of ${name}`}
        source={{ uri: url }}
        resizeMode="contain"
        // Only new images fade in.
        fadeDuration={loadedUrl === url ? 0 : undefined}
        onError={() => setFailedUrls((failed) => [...failed, url])}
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
      <View style={styles.controls}>
        <StepButton
          symbol="‹"
          label="Previous art"
          disabled={shownIndex === 0}
          onPress={() => scrollTo(shownIndex - 1, true)}
        />
        <Text accessibilityLiveRegion="polite" style={styles.art}>
          {isLoading ? 'Loading' : nameOfArt(shownArt)}
        </Text>
        <StepButton
          symbol="›"
          label="Next art"
          disabled={shownIndex === arts.length - 1}
          onPress={() => scrollTo(shownIndex + 1, true)}
        />
      </View>
      {swap && (
        <Button
          label={swap.label}
          variant="secondary"
          disabled={shownArt === cardArt}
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
  message: { color: '#b8c0cc', fontSize: 16, padding: 16, textAlign: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  art: { color: '#ffffff', fontSize: 16 },
});
