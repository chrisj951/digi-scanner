import { useEffect, useEffectEvent, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import { loadCardPhoto } from '../cards/preloadCardPhotos.ts';

const MAX_FAILURES = 3;

type Props = {
  /** Tells the arts of a card apart, see `photoIdOf`. */
  photoId: string;
  /** Called once the image is shown, or it is clear that there is none. */
  onSettled?: () => void;
};

/** The image of a card in a grid. Shows nothing until it is downloaded, once for all copies. */
export function TilePhoto({ photoId, onSettled }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);

  const finishLoading = useEffectEvent((loadedUrl: string | null) => {
    setUrl(loadedUrl);
    if (!loadedUrl) onSettled?.();
  });
  useEffect(() => {
    let isShown = true;
    void loadCardPhoto(photoId).then((loadedUrl) => {
      if (isShown) finishLoading(loadedUrl);
    });
    return () => {
      isShown = false;
    };
  }, [photoId]);

  if (!url || failures === MAX_FAILURES) return null;
  return (
    <Image
      key={failures} // A new image, as one that failed does not try again.
      source={{ uri: url }}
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
