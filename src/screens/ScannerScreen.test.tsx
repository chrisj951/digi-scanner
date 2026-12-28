import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { CardCatalog } from '../cards/CardCatalog';
import type { CardCatalogState } from '../cards/useCardCatalog';
import { ScannerScreen } from './ScannerScreen';

const mockTextScannerCamera = jest.fn();
const mockRequestPermission = jest.fn();
let mockDevice: object | undefined;
let mockPermission: { hasPermission: boolean; canRequestPermission: boolean };
let mockCatalogState: CardCatalogState;

jest.mock('react-native-vision-camera', () => ({
  useCameraDevice: () => mockDevice,
  useCameraPermission: () => ({ ...mockPermission, requestPermission: mockRequestPermission }),
}));
jest.mock('../scanner/TextScannerCamera', () => ({
  TextScannerCamera: (props: unknown) => {
    mockTextScannerCamera(props);
    return null;
  },
}));
jest.mock('../cards/useCardCatalog', () => ({ useCardCatalog: () => mockCatalogState }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockDevice = { id: 'back' };
  mockPermission = { hasPermission: true, canRequestPermission: false };
  mockCatalogState = {
    status: 'ready',
    catalog: new CardCatalog([{ number: 'BT1-010', name: 'Agumon' }]),
  };
});

test('shows and counts the card that the camera reads', async () => {
  await render(<ScannerScreen />);
  expect(screen.getByText('Point the camera at a card number')).toBeOnTheScreen();

  const { onRead, onThumbnail } = mockTextScannerCamera.mock.lastCall[0];
  let now = 10_000;
  const clock = jest.spyOn(Date, 'now').mockImplementation(() => now);
  const lines = [{ text: 'BT1-010 R', x: 50, y: 20, width: 80, height: 10 }];
  await act(async () => {
    // A card that lies still from the start.
    for (let i = 0; i < 20; i++) {
      now += 100;
      onThumbnail([0, 0, 0]);
      onRead(lines);
    }
  });
  clock.mockRestore();
  expect(screen.getByText('Agumon')).toBeOnTheScreen();
  expect(screen.getByLabelText('1 scanned')).toBeOnTheScreen();
  expect(mockRequestPermission).not.toHaveBeenCalled();
});

test('asks for camera access on launch, and again on request', async () => {
  mockPermission = { hasPermission: false, canRequestPermission: true };
  await render(<ScannerScreen />);
  expect(mockRequestPermission).toHaveBeenCalledTimes(1);
  expect(mockTextScannerCamera).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('button', { name: 'Allow camera' }));
  expect(mockRequestPermission).toHaveBeenCalledTimes(2);
});

test('links to settings when camera access was denied', async () => {
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  mockPermission = { hasPermission: false, canRequestPermission: false };
  await render(<ScannerScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Open settings' }));
  expect(openSettings).toHaveBeenCalledTimes(1);
});

test('explains when there is no back camera', async () => {
  mockDevice = undefined;
  await render(<ScannerScreen />);
  expect(screen.getByText('No back camera was found on this device.')).toBeOnTheScreen();
  expect(mockTextScannerCamera).not.toHaveBeenCalled();
});

test('shows that the card list is loading', async () => {
  mockCatalogState = { status: 'loading' };
  await render(<ScannerScreen />);
  expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
});

test('offers a retry when the card list fails to download', async () => {
  const retry = jest.fn();
  mockCatalogState = { status: 'error', retry };
  await render(<ScannerScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalledTimes(1);
});
