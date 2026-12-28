import { act, fireEvent, within } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Alert, Linking } from 'react-native';

import { CardCatalog } from '../cards/CardCatalog';
import type { Card } from '../cards/types';
import type { CardCatalogState } from '../cards/useCardCatalog';

type Detection = { card: Card | null; scanCount: number };

const mockCamera = jest.fn();
const mockRequestPermission = jest.fn();
const mockIdentifier = jest.fn();
let mockDetect: (detection: Detection) => void;
let mockDevice: object | undefined;
let mockPermission: { hasPermission: boolean; canRequestPermission: boolean };
let mockCatalogState: CardCatalogState;

jest.mock('react-native-vision-camera', () => ({
  useCameraDevice: () => mockDevice,
  useCameraPermission: () => ({ ...mockPermission, requestPermission: mockRequestPermission }),
}));
jest.mock('../scanner/TextScannerCamera', () => ({
  TextScannerCamera: (props: unknown) => {
    mockCamera(props);
    return null;
  },
}));
jest.mock('../scanner/useCardIdentifier', () => {
  const { useState } = jest.requireActual('react');
  return {
    useCardIdentifier: (catalog: unknown) => {
      const [detection, setDetection] = useState({ card: null, scanCount: 0 });
      mockIdentifier(catalog);
      mockDetect = setDetection;
      return { ...detection, handleRead: 'handleRead', handleThumbnail: 'handleThumbnail' };
    },
  };
});
jest.mock('../cards/useCardCatalog', () => ({ useCardCatalog: () => mockCatalogState }));

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };
const catalog = new CardCatalog([agumon, gabumon]);

const openApp = () => renderRouter('./src/app');
let scanCount = 0;
const scan = (card: Card) => act(async () => mockDetect({ card, scanCount: ++scanCount }));
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  scanCount = 0;
  mockDevice = { id: 'back' };
  mockPermission = { hasPermission: true, canRequestPermission: false };
  mockCatalogState = { status: 'ready', catalog };
});

describe('scanning', () => {
  test('starts with the camera on and nothing scanned', async () => {
    await openApp();
    expect(screen.getByText('Place a card in view of the camera')).toBeOnTheScreen();
    expect(screen.getByText('0 scanned in total')).toBeOnTheScreen();
    expect(mockIdentifier.mock.lastCall[0]).toBe(catalog);
    expect(mockCamera).toHaveBeenLastCalledWith(
      expect.objectContaining({
        onRead: 'handleRead',
        onThumbnail: 'handleThumbnail',
      }),
    );
    expect(mockRequestPermission).not.toHaveBeenCalled();
  });

  test('counts the copies on top of the stack', async () => {
    await openApp();
    for (const card of [agumon, gabumon, agumon, agumon]) await scan(card);
    expect(screen.getByLabelText('2 of Agumon')).toBeOnTheScreen();
    expect(screen.getByText('4 scanned in total')).toBeOnTheScreen();
  });

  test('corrects a misread card', async () => {
    await openApp();
    await scan(gabumon);
    await act(async () => mockDetect({ card: agumon, scanCount }));
    expect(screen.getByLabelText('1 of Agumon')).toBeOnTheScreen();
    expect(screen.getByText('1 scanned in total')).toBeOnTheScreen();
  });

  test('lets only the copies on top be changed by hand', async () => {
    await openApp();
    for (const card of [agumon, gabumon, agumon]) await scan(card);
    await press('Remove one Agumon');
    expect(screen.getByLabelText('0 of Agumon')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Remove one Agumon' })).toBeDisabled();
    expect(screen.getByText('2 scanned in total')).toBeOnTheScreen();

    await press('Add one Agumon');
    await press('Add one Agumon');
    expect(screen.getByLabelText('2 of Agumon')).toBeOnTheScreen();
    expect(screen.getByText('4 scanned in total')).toBeOnTheScreen();
  });
});

describe('the list of scanned cards', () => {
  async function openList(...cards: Card[]) {
    await openApp();
    for (const card of cards) await scan(card);
    await press('Done');
  }
  /** The camera screen stays mounted below, so look only at the visible list. */
  const list = () => within(screen.getByTestId('scanned-cards'));
  const names = () => list().getAllByText(/mon$/).map((element) => element.props.children);

  test('shows every card in the order it was scanned', async () => {
    await openList(gabumon, agumon, gabumon);
    expect(screen).toHavePathname('/scanned');
    expect(names()).toEqual(['Gabumon', 'Agumon', 'Gabumon']);
    expect(list().getByText('3 cards')).toBeOnTheScreen();
  });

  test('removes just the chosen card and renumbers the rest', async () => {
    await openList(gabumon, agumon, gabumon);
    await fireEvent.press(list().getByRole('button', { name: 'Remove card 1, Gabumon' }));
    expect(names()).toEqual(['Agumon', 'Gabumon']);
    expect(list().getByRole('button', { name: 'Remove card 2, Gabumon' })).toBeOnTheScreen();
    expect(list().queryByRole('button', { name: /Add/ })).toBeNull();
  });

  test('is not changed by cards that are detected while it is open', async () => {
    await openList(agumon);
    await scan(gabumon);
    expect(names()).toEqual(['Agumon']);
  });

  test('says when it is empty', async () => {
    await openList();
    expect(screen.getByText('No cards scanned yet.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'New session' })).toBeDisabled();
  });

  test('keeps the session when scanning continues', async () => {
    await openList(agumon);
    expect(list().getByText('1 card')).toBeOnTheScreen();
    await press('Keep scanning');
    expect(screen).toHavePathname('/');
    await scan(agumon);
    expect(screen.getByLabelText('2 of Agumon')).toBeOnTheScreen();
  });

  test('starts a new session only after confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await openList(agumon);
    await press('New session');
    expect(names()).toEqual(['Agumon']);

    const confirm = alert.mock.lastCall![2]!.find(({ text }) => text === 'Clear list')!;
    await act(async () => confirm.onPress!());
    expect(screen).toHavePathname('/');
    expect(screen.getByText('0 scanned in total')).toBeOnTheScreen();
  });
});

describe('when scanning is not possible', () => {
  test('asks for camera access on launch, and again on request', async () => {
    mockPermission = { hasPermission: false, canRequestPermission: true };
    await openApp();
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(mockCamera).not.toHaveBeenCalled();
    await press('Allow camera');
    expect(mockRequestPermission).toHaveBeenCalledTimes(2);
  });

  test('links to settings when camera access was denied', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    mockPermission = { hasPermission: false, canRequestPermission: false };
    await openApp();
    await press('Open settings');
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  test('explains when there is no back camera', async () => {
    mockDevice = undefined;
    await openApp();
    expect(screen.getByText('No back camera was found on this device.')).toBeOnTheScreen();
    expect(mockCamera).not.toHaveBeenCalled();
  });

  test('shows that the card list is loading', async () => {
    mockCatalogState = { status: 'loading' };
    await openApp();
    expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
    expect(mockIdentifier.mock.lastCall[0]).toBeNull();
  });

  test('offers a retry when the card list fails to download', async () => {
    const retry = jest.fn();
    mockCatalogState = { status: 'error', retry };
    await openApp();
    await press('Try again');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
