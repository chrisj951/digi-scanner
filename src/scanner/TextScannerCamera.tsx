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

import type { TextLine } from './types.ts';

/** The recognizer repeats its last read on every frame until it has a new one. */
const REPEAT_INTERVAL_MS = 250;

const RECOGNITION_OPTIONS = {
  language: 'latin',
  frameSkipThreshold: 3,
  useLightweightMode: true,
} as const;

type Props = {
  device: CameraDevice;
  /** Called with all lines in view when they change, and regularly while they don't. */
  onRead: (lines: TextLine[]) => void;
  style?: StyleProp<ViewStyle>;
};

/** Camera preview that continuously reads text. Knows nothing about cards. */
export function TextScannerCamera({ device, onRead, style }: Props) {
  const isActive = useIsAppActive();
  const { scanText } = useTextRecognition(RECOGNITION_OPTIONS);

  const latestOnRead = useRef(onRead);
  useEffect(() => {
    latestOnRead.current = onRead;
  }, [onRead]);

  const lastRead = useRef({ content: '', at: 0 });
  const handleRead = useCallback((lines: TextLine[]) => {
    const now = Date.now();
    const content = JSON.stringify(lines);
    const isRepeat = content === lastRead.current.content;
    if (isRepeat && now - lastRead.current.at < REPEAT_INTERVAL_MS) return;
    lastRead.current = { content, at: now };
    latestOnRead.current(lines);
  }, []);

  const onFrame = useCallback(
    (frame: Frame) => {
      'worklet';
      try {
        const lines: TextLine[] = [];
        for (const block of scanText(frame).blocks) {
          for (const { lineText, lineFrame } of block.lines) {
            lines.push({
              text: lineText,
              x: lineFrame.boundingCenterX,
              y: lineFrame.boundingCenterY,
              width: lineFrame.width,
              height: lineFrame.height,
            });
          }
        }
        scheduleOnRN(handleRead, lines);
      } catch (error) {
        // One unreadable frame should not stop the scanner.
        console.warn('Could not read text from a camera frame', String(error));
      } finally {
        frame.dispose();
      }
    },
    [handleRead, scanText],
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
