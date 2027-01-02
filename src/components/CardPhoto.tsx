import { useRef, useState, type Ref } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
  type ScrollViewProps,
} from 'react-native';

import { artOf, artPhotoId, CARD_PHOTO_ASPECT_RATIO } from '../cards/cardPhoto.ts';
import { cardPhotoUrls } from '../cards/photoSources.ts';
import { findLoadedPhoto } from '../cards/preloadCardPhotos.ts';
import type { Card } from '../cards/types.ts';
import { useCardArts } from '../cards/useCardArts.ts';
import { Button } from './Button';
import { formatCardNumber, fullNameOfArt, nameOfArt } from './formatCardNumber.ts';
import { StepButton } from './StepButton';

type Props = {
  card: Pick<Card, 'number' | 'stars' | 'art'>;
  /** Ways to pick the art on screen for the card, each with a button. */
  swaps?: { label: string; onSwap: (art: number) => void }[];
  /** Called with the art that comes on screen by swiping. */
  onShow?: (art: number) => void;
};

/**
 * An image of a card, loaded from the internet. Swiping goes to the other arts of the card, once
 * those are found. The buttons do the same, as a mouse can't swipe. They are always there, so that
 * finding arts doesn't move what is below them.
 */
export function CardPhoto({ card, swaps = [], onShow }: Props) {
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
      <Pages
        // Starts over at the right place once the width is known, and when arts are found that come
        // before the one on screen. Moving there is not reliable on Android: it ignores `scrollTo`
        // while the pages have no width, and `maintainVisibleContentPosition` can go too far.
        key={[width, ...arts].join()}
        ref={pages}
        startX={shownIndex * width}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        // Browsers ignore `startX`.
        onContentSizeChange={() => scrollTo(shownIndex, false)}
        onScroll={({ nativeEvent }) => {
          const index = Math.round(nativeEvent.contentOffset.x / width);
          const art = arts[index] ?? shownArt;
          setShownArt(art);
          onShow?.(art);
        }}
      >
        {arts.map((art, index) => (
          <View key={art} style={[styles.page, { width }]}>
            {renderPhoto(art, index)}
          </View>
        ))}
      </Pages>
      <View style={styles.controls}>
        <StepButton
          symbol="‹"
          label="Previous art"
          disabled={shownIndex === 0}
          onPress={() => scrollTo(shownIndex - 1, true)}
        />
        <Text accessibilityLiveRegion="polite" style={styles.art}>
          {isLoading ? 'Loading' : fullNameOfArt(number, shownArt)}
        </Text>
        <StepButton
          symbol="›"
          label="Next art"
          disabled={shownIndex === arts.length - 1}
          onPress={() => scrollTo(shownIndex + 1, true)}
        />
      </View>
      {swaps.map(({ label, onSwap }, index) => (
        <Button
          key={index} // The label can have a count that changes.
          label={label}
          variant="secondary"
          disabled={shownArt === cardArt}
          onPress={() => onSwap(shownArt)}
        />
      ))}
    </View>
  );
}

type PagesProps = ScrollViewProps & { ref: Ref<ScrollViewInstance>; startX: number };

/** Pages to swipe through. Only the first `startX` counts, as a new one would interrupt a swipe. */
function Pages({ startX, ...props }: PagesProps) {
  const [start] = useState({ x: startX, y: 0 });
  return (
    <ScrollView
      testID="arts"
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      contentOffset={start}
      style={styles.pages}
      {...props}
    />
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
  controls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  art: { flex: 1, color: '#ffffff', fontSize: 16, textAlign: 'center' },
});
