import { useCallback, useEffect, useRef, useState } from 'react';

import { PlacementDetector } from './PlacementDetector.ts';
import type { Thumbnail } from './types.ts';

/** How long the feedback stays off between two cards, so that each one is noticed. */
const MIN_OFF_MS = 100;
/** Pictures that follow sooner than this may be skipped by the detector, which isn't movement. */
const MOVING_AFTER_MS = 80;

/**
 * Tells whether to show that the card in view was scanned: from each scan until the picture moves.
 * It only watches, with a detector of its own, so it can't influence the scanning.
 */
export function useScanFeedback(scanCount: number) {
  const [isScanned, setIsScanned] = useState(false);
  const detector = useRef<PlacementDetector | null>(null);
  /** Since when the feedback is off, or null while it is on. */
  const offSince = useRef<number | null>(0);

  /** Whether the scanned card may still be settling, which isn't the next movement. */
  const isSettling = useRef(false);

  const turnOff = useCallback(() => {
    if (offSince.current !== null) return;
    offSince.current = Date.now();
    setIsScanned(false);
  }, []);

  useEffect(() => {
    if (scanCount === 0) return;
    isSettling.current = Boolean(detector.current?.scene.arriving);
    turnOff(); // Usually it is off already, unless the change of cards was too small to notice.
    const wait = Math.max(0, offSince.current! + MIN_OFF_MS - Date.now());
    const timer = setTimeout(() => {
      offSince.current = null;
      setIsScanned(true);
    }, wait);
    return () => clearTimeout(timer);
  }, [scanCount, turnOff]);

  const handleThumbnail = useCallback(
    (thumbnail: Thumbnail) => {
      const now = Date.now();
      detector.current ??= new PlacementDetector();
      detector.current.update(thumbnail, now);
      const { still, arriving } = detector.current.scene;
      if (!arriving) isSettling.current = false;
      if (isSettling.current) return;
      if (!still || now - still.until >= MOVING_AFTER_MS) turnOff();
    },
    [turnOff],
  );

  return { isScanned, handleThumbnail };
}
