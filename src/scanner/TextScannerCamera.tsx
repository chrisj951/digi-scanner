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

/** Reads arrive once per frame, mostly repeated; this is how often to use one. */
const READ_INTERVAL_MS = 250;

const RECOGNITION_OPTIONS = {
  language: 'latin',
  frameSkipThreshold: 3,
  useLightweightMode: true,
} as const;

type Props = {
  device: CameraDevice;
  /** Called a few times per second with all text in view, or '' for none. */
  onText: (text: string) => void;
  style?: StyleProp<ViewStyle>;
};

/** Camera preview that continuously reads text. Knows nothing about cards. */
export function TextScannerCamera({ device, onText, style }: Props) {
  const isActive = useIsAppActive();
  const { scanText } = useTextRecognition(RECOGNITION_OPTIONS);

  const latestOnText = useRef(onText);
  useEffect(() => {
    latestOnText.current = onText;
  }, [onText]);

  const lastReadAt = useRef(0);
  const handleRead = useCallback((text: string) => {
    const now = Date.now();
    if (now - lastReadAt.current < READ_INTERVAL_MS) return;
    lastReadAt.current = now;
    latestOnText.current(text);
  }, []);

  const onFrame = useCallback(
    (frame: Frame) => {
      'worklet';
      try {
        scheduleOnRN(handleRead, scanText(frame).resultText);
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
