import { useEffect, useEffectEvent, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import { findLoadedPhoto, loadCardPhoto, type LoadedPhoto } from '../cards/preloadCardPhotos.ts';

const MAX_FAILURES = 3;

type Props = {
  /** Tells the arts of a card apart, see `photoIdOf`. */
  photoId: string;
  /** Called once the image is shown, or it is clear that there is none. */
  onSettled?: () => void;
};

/** The image of a card in a grid. Shows nothing until it is loaded, once for all copies. */
export function TilePhoto({ photoId, onSettled }: Props) {
  // Without this, images that were shown before would be gone for a moment.
  const [loadedBefore] = useState(() => findLoadedPhoto(photoId));
  const [photo, setPhoto] = useState<LoadedPhoto | null>(loadedBefore ?? null);
  const [failures, setFailures] = useState(0);

  const finishLoading = useEffectEvent((loaded: LoadedPhoto | null) => {
    setPhoto(loaded);
    if (!loaded) onSettled?.();
  });
  useEffect(() => {
    if (loadedBefore) return;
    let isShown = true;
    void loadCardPhoto(photoId).then((loaded) => {
      if (isShown) finishLoading(loaded);
    });
    return () => {
      isShown = false;
    };
  }, [photoId, loadedBefore]);

  if (!photo || failures === MAX_FAILURES) return null;
  return (
    <Image
      key={failures} // A new image, as one that failed does not try again.
      source={{ uri: photo.url }}
      resizeMode="cover"
      // Only new images fade in. With `onSettled`, none do, as they would still be see-through when
      // they count as loaded.
      fadeDuration={onSettled || loadedBefore || photo.wasCached ? 0 : undefined}
      onLoad={onSettled}
      onError={() => {
        setFailures(failures + 1);
        if (failures + 1 === MAX_FAILURES) onSettled?.();
      }}
      style={StyleSheet.absoluteFill}
    />
  );
}
