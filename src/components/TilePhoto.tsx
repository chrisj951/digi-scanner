import { useEffect, useEffectEvent, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import { cardPhotoUrl } from '../cards/cardPhoto.ts';
import { loadCardPhoto } from '../cards/preloadCardPhotos.ts';

const MAX_FAILURES = 3;

type Props = {
  number: string;
  /** Called once the image is shown, or it is clear that there is none. */
  onSettled?: () => void;
};

/** The image of a card in a grid. Shows nothing until it is downloaded, once for all copies. */
export function TilePhoto({ number, onSettled }: Props) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [failures, setFailures] = useState(0);

  const finishLoading = useEffectEvent((loaded: boolean) => {
    setIsLoaded(loaded);
    if (!loaded) onSettled?.();
  });
  useEffect(() => {
    let isShown = true;
    void loadCardPhoto(number).then((loaded) => {
      if (isShown) finishLoading(loaded);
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
      // Otherwise it is still see-through when it counts as loaded.
      fadeDuration={onSettled ? 0 : undefined}
      onLoad={onSettled}
      onError={() => {
        setFailures(failures + 1);
        if (failures + 1 === MAX_FAILURES) onSettled?.();
      }}
      style={StyleSheet.absoluteFill}
    />
  );
}
