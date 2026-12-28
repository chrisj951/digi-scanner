import { useEffect, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import { cardPhotoUrl } from '../cards/cardPhoto.ts';
import { loadCardPhoto } from '../cards/preloadCardPhotos.ts';

const MAX_FAILURES = 3;

/** The picture of a card in a grid. Shows nothing until it is downloaded, once for all copies. */
export function TilePhoto({ number }: { number: string }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [failures, setFailures] = useState(0);

  useEffect(() => {
    let isShown = true;
    void loadCardPhoto(number).then((loaded) => {
      if (isShown) setIsLoaded(loaded);
    });
    return () => {
      isShown = false;
    };
  }, [number]);

  if (!isLoaded || failures === MAX_FAILURES) return null;
  return (
    <Image
      key={failures} // A new image, as one that failed does not try again.
      source={{ uri: cardPhotoUrl(number) }}
      resizeMode="cover"
      onError={() => setFailures(failures + 1)}
      style={StyleSheet.absoluteFill}
    />
  );
}
