import { act, render } from '@testing-library/react-native';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import type { CameraDevice } from 'react-native-vision-camera';

import { TextScannerCamera } from './TextScannerCamera';

type Frame = { dispose: jest.Mock };
type FrameOutputOptions = { onFrame: (frame: Frame) => void; pixelFormat: string };

const mockCamera = jest.fn();
const mockUseFrameOutput = jest.fn();
const mockScanText = jest.fn();

const mockReadThumbnail = jest.fn();
jest.mock('./readThumbnail', () => ({
  readThumbnail: (frame: unknown) => mockReadThumbnail(frame),
}));
jest.mock('react-native-vision-camera', () => ({
  Camera: (props: unknown) => {
    mockCamera(props);
    return null;
  },
  CommonResolutions: { FHD_16_9: { width: 1080, height: 1920 } },
  useFrameOutput: (options: unknown) => mockUseFrameOutput(options),
}));
jest.mock('react-native-vision-camera-ocr-plus', () => ({
  useTextRecognition: () => ({ scanText: mockScanText }),
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (callback: (...args: unknown[]) => void, ...args: unknown[]) => callback(...args),
}));

const device = { id: 'back' } as CameraDevice;
const originalPlatform = Platform.OS;
const originalAppState = AppState.currentState;
let now = 0;
let changeAppState: (state: AppStateStatus) => void;
const removeListener = jest.fn();
const onThumbnail = jest.fn();
const onStarArea = jest.fn();
const mockReadStarArea = jest.fn();
jest.mock('./readStarArea', () => ({
  readStarArea: (...args: unknown[]) => mockReadStarArea(...args),
}));
let readsArt = true;
const onArtArea = jest.fn();
const mockReadArtArea = jest.fn();
jest.mock('./readArtArea', () => ({
  readArtArea: (...args: unknown[]) => mockReadArtArea(...args),
}));

const frameOutputOptions = (): FrameOutputOptions => mockUseFrameOutput.mock.lastCall[0];
const isCameraActive = () => mockCamera.mock.lastCall[0].isActive;

const lineOf = (text: string) => ({ text, x: 50, y: 20, width: 80, height: 10 });

let hasCorners = true;

function sendFrame(...texts: string[]): Frame {
  const frame = { dispose: jest.fn(), orientation: 'left' };
  const lineFrame = { x: 0, y: 0, boundingCenterX: 50, boundingCenterY: 20, width: 80, height: 10 };
  mockScanText.mockReturnValueOnce({
    blocks: texts.map((lineText) => ({
      lines: [
        {
          lineText,
          lineFrame,
          elements: lineText.split(' ').map((elementText) => ({
            elementText,
            elementFrame: lineFrame,
            // Slightly tilted. The plugin has none if the text recognition doesn't know them.
            elementCornerPoints: hasCorners
              ? [
                  { x: 10, y: 10 },
                  { x: 90, y: 14 },
                  { x: 88, y: 24 },
                  { x: 8, y: 20 },
                ]
              : [],
          })),
        },
      ],
    })),
  });
  frameOutputOptions().onFrame(frame);
  return frame;
}

beforeEach(() => {
  jest.clearAllMocks();
  now = 10_000;
  const memory = globalThis as { lastThumbnailAt?: number; lastAreasAt?: number };
  delete memory.lastThumbnailAt;
  delete memory.lastAreasAt;
  AppState.currentState = 'active';
  mockUseFrameOutput.mockReturnValue('frame-output');
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    changeAppState = listener as typeof changeAppState;
    return { remove: removeListener } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  Platform.OS = originalPlatform;
  AppState.currentState = originalAppState;
  jest.restoreAllMocks();
});

test('passes the device and frame output to the camera', async () => {
  await render(
    <TextScannerCamera
      device={device}
      onRead={jest.fn()}
      onThumbnail={onThumbnail}
      onStarArea={onStarArea}
      readsArt={readsArt}
      onArtArea={onArtArea}
    />,
  );
  expect(mockCamera).toHaveBeenLastCalledWith(
    expect.objectContaining({ device, isActive: true, outputs: ['frame-output'] }),
  );
});

test('reports new text at once but limits repeats, and releases every frame', async () => {
  const onRead = jest.fn();
  await render(
    <TextScannerCamera
      device={device}
      onRead={onRead}
      onThumbnail={onThumbnail}
      onStarArea={onStarArea}
      readsArt={readsArt}
      onArtArea={onArtArea}
    />,
  );

  const frames = [sendFrame('first', 'line')];
  now += 100;
  frames.push(sendFrame('first', 'line'));
  expect(onRead).toHaveBeenCalledTimes(1);
  now += 150;
  frames.push(sendFrame('first', 'line'));
  now += 10;
  frames.push(sendFrame());

  const firstRead = [lineOf('first'), lineOf('line')];
  expect(onRead.mock.calls).toEqual([[firstRead], [firstRead], [[]]]);
  frames.forEach((frame) => expect(frame.dispose).toHaveBeenCalledTimes(1));
});

test('reports a thumbnail at most ten times a second', async () => {
  mockReadThumbnail.mockReturnValue([1, 2, 3]);
  await render(
    <TextScannerCamera
      device={device}
      onRead={jest.fn()}
      onThumbnail={onThumbnail}
      onStarArea={onStarArea}
      readsArt={readsArt}
      onArtArea={onArtArea}
    />,
  );
  for (let i = 0; i < 7; i++) {
    sendFrame();
    now += 33;
  }
  expect(onThumbnail.mock.calls).toEqual([[[1, 2, 3]], [[1, 2, 3]]]);
});

test('uses the latest callback', async () => {
  const first = jest.fn();
  const second = jest.fn();
  const { rerender } = await render(
    <TextScannerCamera
      device={device}
      onRead={first}
      onThumbnail={onThumbnail}
      onStarArea={onStarArea}
      readsArt={readsArt}
      onArtArea={onArtArea}
    />,
  );
  await rerender(
    <TextScannerCamera
      device={device}
      onRead={second}
      onThumbnail={onThumbnail}
      onStarArea={onStarArea}
      readsArt={readsArt}
      onArtArea={onArtArea}
    />,
  );
  sendFrame('BT1-010');
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledWith([lineOf('BT1-010')]);
});

test('survives a frame that cannot be read', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const onRead = jest.fn();
  await render(
    <TextScannerCamera
      device={device}
      onRead={onRead}
      onThumbnail={onThumbnail}
      onStarArea={onStarArea}
      readsArt={readsArt}
      onArtArea={onArtArea}
    />,
  );

  const frame = { dispose: jest.fn() };
  mockScanText.mockImplementationOnce(() => {
    throw new Error('Recognition failed');
  });
  frameOutputOptions().onFrame(frame);

  expect(warn).toHaveBeenCalledTimes(1);
  expect(onRead).not.toHaveBeenCalled();
  expect(frame.dispose).toHaveBeenCalledTimes(1);
});

test.each([
  ['android', 'rgb'],
  ['ios', 'yuv'],
] as const)('requests the right frame format on %s', async (platform, pixelFormat) => {
  Platform.OS = platform;
  await render(
    <TextScannerCamera
      device={device}
      onRead={jest.fn()}
      onThumbnail={onThumbnail}
      onStarArea={onStarArea}
      readsArt={readsArt}
      onArtArea={onArtArea}
    />,
  );
  expect(frameOutputOptions().pixelFormat).toBe(pixelFormat);
});

test('runs the camera only while the app is in the foreground', async () => {
  const { unmount } = await render(
    <TextScannerCamera
      device={device}
      onRead={jest.fn()}
      onThumbnail={onThumbnail}
      onStarArea={onStarArea}
      readsArt={readsArt}
      onArtArea={onArtArea}
    />,
  );
  await act(async () => changeAppState('background'));
  expect(isCameraActive()).toBe(false);
  await act(async () => changeAppState('active'));
  expect(isCameraActive()).toBe(true);
  await unmount();
  expect(removeListener).toHaveBeenCalledTimes(1);
});

describe('the area with the stars', () => {
  const show = () =>
    render(
      <TextScannerCamera
        device={device}
        onRead={jest.fn()}
        onThumbnail={onThumbnail}
        onStarArea={onStarArea}
        readsArt={readsArt}
        onArtArea={onArtArea}
      />,
    );

  test('is passed on a few times a second, for card numbers only', async () => {
    mockReadStarArea.mockReturnValue([1, 2, 3]);
    await show();
    sendFrame('Greymon');
    expect(onStarArea).not.toHaveBeenCalled();
    const frame = sendFrame('DIGI-EGG', 'Greymon BT17-102', 'BT17-1020');
    expect(mockReadStarArea).toHaveBeenCalledWith(
      frame,
      expect.objectContaining({
        text: 'BT17-102',
        left: { x: 10, y: 18 },
        right: { x: 90, y: 22 },
      }),
    );
    now += 50;
    sendFrame('BT17-102');
    expect(onStarArea.mock.calls).toEqual([['BT17-102', [1, 2, 3]]]);
    now += 50;
    sendFrame('BT17-102');
    expect(onStarArea).toHaveBeenCalledTimes(2);
  });

  test('is passed on together with the art', async () => {
    mockReadArtArea.mockReturnValue([4, 5, 6]);
    await show();
    const frame = sendFrame('BT17-102');
    expect(onArtArea.mock.calls).toEqual([['BT17-102', [4, 5, 6]]]);
    const number = expect.objectContaining({ text: 'BT17-102' });
    expect(mockReadArtArea).toHaveBeenCalledWith(frame, number, false);
  });

  test('is passed on without the art if that is not needed', async () => {
    readsArt = false;
    await show();
    readsArt = true;
    sendFrame('BT17-102');
    expect(onStarArea).toHaveBeenCalledTimes(1);
    expect(mockReadArtArea).not.toHaveBeenCalled();
    expect(onArtArea).not.toHaveBeenCalled();
  });

  test('is left out if the rarity is next to the number, unlike the art', async () => {
    await show();
    sendFrame('P-036S');
    expect(onStarArea).not.toHaveBeenCalled();
    const number = expect.objectContaining({ text: 'P-036S' });
    expect(mockReadArtArea).toHaveBeenCalledWith(expect.anything(), number, true);
    expect(onArtArea).toHaveBeenCalledTimes(1);
  });

  test('is found on Android, where the corners lie like the sensor', async () => {
    Platform.OS = 'android';
    await show();
    sendFrame('BT17-102');
    expect(mockReadStarArea).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        text: 'BT17-102',
        left: { x: 52, y: -20 },
        right: { x: 48, y: 60 },
      }),
    );
  });

  test('is left out if the position of the number is not known exactly', async () => {
    await show();
    hasCorners = false;
    sendFrame('BT17-102');
    hasCorners = true;
    expect(onStarArea).not.toHaveBeenCalled();
  });

  test('does not keep the text from being read if it fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockReadStarArea.mockImplementation(() => {
      throw new Error('No pixels');
    });
    const onRead = jest.fn();
    await render(
      <TextScannerCamera
        device={device}
        onRead={onRead}
        onThumbnail={onThumbnail}
        onStarArea={onStarArea}
        readsArt={readsArt}
        onArtArea={onArtArea}
      />,
    );
    const frame = sendFrame('BT17-102');
    expect(onRead).toHaveBeenCalledWith([lineOf('BT17-102')]);
    expect(frame.dispose).toHaveBeenCalled();
  });
});
