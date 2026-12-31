import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, type StyleProp, type ViewStyle } from 'react-native';
import {
  Camera,
  CommonResolutions,
  useFrameOutput,
  type CameraDevice,
  type Frame,
} from 'react-native-vision-camera';
import { useTextRecognition } from 'react-native-vision-camera-ocr-plus';
import { scheduleOnRN } from 'react-native-worklets';

import { locateNumber } from './locateNumber.ts';
import type { NumberPosition } from './readArea.ts';
import { type ArtArea, readArtArea } from './readArtArea.ts';
import { readStarArea, type StarArea } from './readStarArea.ts';
import { readThumbnail } from './readThumbnail.ts';
import type { TextLine, Thumbnail } from './types.ts';

/** The recognizer repeats its last read on every frame until it has a new one. */
const REPEAT_INTERVAL_MS = 250;

/** How often to check the picture for movement. */
const THUMBNAIL_INTERVAL_MS = 100;

/** How often to copy the parts of the picture around card numbers. */
const AREAS_INTERVAL_MS = 100;
/** Usually only one card is in view, and more would take too long. */
const MAX_CARD_NUMBERS = 2;
/** Text that is nothing but a card number, or almost, as letters and digits can be mixed up. */
const CARD_NUMBER = /^[A-Z0-9]{1,5}-(?=[A-Z]*\d)[A-Z0-9]{2,3}$/;
/** On older cards, the rarity right next to the number can become part of it, as in "P-036S". */
const CARD_NUMBER_AND_RARITY = /^[A-Z0-9]{1,5}-(?=[A-Z]*\d)[A-Z0-9]{3}\S{1,2}$/;

const RECOGNITION_OPTIONS = {
  language: 'latin',
  // It skips frames while it is busy anyway, so waiting longer would only delay the scanning.
  frameSkipThreshold: 1,
  useLightweightMode: true,
} as const;

type Props = {
  device: CameraDevice;
  /** Called with all lines in view when they change, and regularly while they don't. */
  onRead: (lines: TextLine[]) => void;
  /** Called several times a second with a tiny version of the picture. */
  onThumbnail: (thumbnail: Thumbnail) => void;
  /** Called a few times a second for each card number in view, with the picture next to it. */
  onStarArea: (text: string, area: StarArea) => void;
  /** Whether to copy the art as well. Only few cards need that, so it is off for all others. */
  readsArt: boolean;
  /** The same with a tiny picture of the art of the card, while `readsArt` is on. */
  onArtArea: (text: string, area: ArtArea) => void;
  style?: StyleProp<ViewStyle>;
};

/** Camera preview that continuously reads text. Knows nothing about cards. */
export function TextScannerCamera({
  device,
  onRead,
  onThumbnail,
  onStarArea,
  readsArt,
  onArtArea,
  style,
}: Props) {
  const isActive = useIsAppActive();
  const { scanText } = useTextRecognition(RECOGNITION_OPTIONS);

  const latestOnRead = useRef(onRead);
  const latestOnThumbnail = useRef(onThumbnail);
  const latestOnStarArea = useRef(onStarArea);
  const latestOnArtArea = useRef(onArtArea);
  useEffect(() => {
    latestOnRead.current = onRead;
    latestOnThumbnail.current = onThumbnail;
    latestOnStarArea.current = onStarArea;
    latestOnArtArea.current = onArtArea;
  }, [onRead, onThumbnail, onStarArea, onArtArea]);

  const handleThumbnail = useCallback((thumbnail: Thumbnail) => {
    latestOnThumbnail.current(thumbnail);
  }, []);

  const handleStarArea = useCallback((text: string, area: StarArea) => {
    latestOnStarArea.current(text, area);
  }, []);

  const handleArtArea = useCallback((text: string, area: ArtArea) => {
    latestOnArtArea.current(text, area);
  }, []);

  const lastRead = useRef({ content: '', at: 0 });
  const handleRead = useCallback((lines: TextLine[]) => {
    const now = Date.now();
    const content = JSON.stringify(lines);
    const isRepeat = content === lastRead.current.content;
    if (isRepeat && now - lastRead.current.at < REPEAT_INTERVAL_MS) return;
    lastRead.current = { content, at: now };
    latestOnRead.current(lines);
  }, []);

  // The text recognition only turns them upright on iOS.
  const hasUprightCorners = Platform.OS === 'ios';
  const onFrame = useCallback(
    (frame: Frame) => {
      'worklet';
      try {
        // Worklets keep their own globals, which last from frame to frame.
        const memory = globalThis as { lastThumbnailAt?: number; lastAreasAt?: number };
        const now = Date.now();
        if (now - (memory.lastThumbnailAt ?? 0) >= THUMBNAIL_INTERVAL_MS) {
          memory.lastThumbnailAt = now;
          scheduleOnRN(handleThumbnail, readThumbnail(frame));
        }

        const lines: TextLine[] = [];
        /** Single words, as a line may also have the name of the card. */
        const cardNumbers: (NumberPosition & { hasRarity: boolean })[] = [];
        const orientation = hasUprightCorners ? 'up' : frame.orientation;
        for (const block of scanText(frame).blocks) {
          for (const { lineText, lineFrame, elements } of block.lines) {
            lines.push({
              text: lineText,
              x: lineFrame.boundingCenterX,
              y: lineFrame.boundingCenterY,
              width: lineFrame.width,
              height: lineFrame.height,
            });
            for (const { elementText, elementFrame, elementCornerPoints } of elements) {
              const hasRarity = CARD_NUMBER_AND_RARITY.test(elementText);
              if (!hasRarity && !CARD_NUMBER.test(elementText)) continue;
              const center = { x: elementFrame.boundingCenterX, y: elementFrame.boundingCenterY };
              const position = locateNumber(elementText, center, orientation, elementCornerPoints);
              if (position) cardNumbers.push({ ...position, hasRarity });
            }
          }
        }
        scheduleOnRN(handleRead, lines);

        // Last, so that it can't get in the way of detecting cards.
        if (cardNumbers.length > 0 && now - (memory.lastAreasAt ?? 0) >= AREAS_INTERVAL_MS) {
          memory.lastAreasAt = now;
          for (const cardNumber of cardNumbers.slice(0, MAX_CARD_NUMBERS)) {
            const { text, hasRarity } = cardNumber;
            // Cards that have their rarity there are older than the stars.
            if (!hasRarity) scheduleOnRN(handleStarArea, text, readStarArea(frame, cardNumber));
            if (readsArt) {
              scheduleOnRN(handleArtArea, text, readArtArea(frame, cardNumber, hasRarity));
            }
          }
        }
      } catch (error) {
        // One unreadable frame should not stop the scanner.
        console.warn('Could not read a camera frame', String(error));
      } finally {
        frame.dispose();
      }
    },
    [
      handleArtArea,
      handleRead,
      handleStarArea,
      handleThumbnail,
      hasUprightCorners,
      readsArt,
      scanText,
    ],
  );

  const frameOutput = useFrameOutput({
    onFrame,
    // Card numbers are tiny, so the default 720p is not sharp enough.
    targetResolution: CommonResolutions.FHD_16_9,
    // The text recognition plugin can only read RGB frames on Android.
    pixelFormat: Platform.OS === 'android' ? 'rgb' : 'yuv',
  });

  return <Camera style={style} device={device} isActive={isActive} outputs={[frameOutput]} />;
}

function useIsAppActive(): boolean {
  const [isActive, setIsActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setIsActive(state === 'active');
    });
    return () => subscription.remove();
  }, []);
  return isActive;
}
