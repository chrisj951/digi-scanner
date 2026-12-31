import { fireEvent, render, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { BackHandler } from 'react-native';

import { CardCatalog } from '../cards/CardCatalog';
import { changeCollection, createCollection, type Collection } from '../collections/collection';
import { ScannerScreen } from './ScannerScreen.web';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const mockCatalog = new CardCatalog([agumon]);
let mockCollections: Collection[];

jest.mock('../platform/isWindowsApp', () => ({ isWindowsApp: true }));
jest.mock('./ScannerScreen', () => jest.requireActual('./ScannerScreen.web'));
jest.mock('../cards/useCardCatalog', () => ({
  useCardCatalog: () => ({ status: 'ready', catalog: mockCatalog }),
}));
jest.mock('../cards/cardArts', () => ({
  findArts: async () => [0],
  findSavedArts: async () => null,
}));
jest.mock('../cards/preloadCardPhotos', () => ({
  preloadCardPhotos: jest.fn(),
  findLoadedPhoto: () => undefined,
  loadCardPhoto: async () => null,
}));
jest.mock('../prices/priceStore', () => ({
  getPrices: () => null,
  subscribeToPrices: () => () => {},
  updatePrices: async () => {},
}));
jest.mock('../cards/cardStore', () => ({ readSavedCards: async () => null }));
jest.mock('../collections/collectionStore', () => ({
  loadCollections: () => mockCollections,
  saveCollections: jest.fn(),
}));
jest.mock('../collections/viewSettings', () => ({
  loadShowCollectionImages: () => false,
  loadShowDeckImages: () => true,
  loadShowPictures: () => true,
  loadLastTab: () => 'index',
  saveLastTab: () => {},
}));
jest.mock('../collections/shareImage', () => ({ shareImage: jest.fn() }));
jest.mock('../drive/driveSettings', () => ({
  loadDriveSettings: () => ({ autoSave: false, saved: {}, deleted: [] }),
}));

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });

beforeEach(() => {
  mockCollections = [
    changeCollection(createCollection('box1', 'Box 1'), { type: 'scanned', card: agumon }),
  ];
});

test('says that scanning needs the Android app', async () => {
  await render(<ScannerScreen />);
  expect(screen.getByText(/only possible in the Android app/)).toBeOnTheScreen();
});

test('does not offer to scan cards', async () => {
  await open('/collection/box1');
  expect(screen.getByRole('button', { name: 'Add by name' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Scan cards' })).toBeNull();
});

test('continues a new collection by adding cards by name', async () => {
  mockCollections = [];
  const { getPathname } = await open('/');
  expect(screen.getByText(/Create one to start adding cards/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'New collection' }));
  await fireEvent.changeText(screen.getByLabelText('Collection name'), 'Box 2');
  await fireEvent.press(screen.getByRole('button', { name: 'Add cards' }));
  expect(getPathname()).toMatch(/^\/collection\/\w+\/add$/);
});

test('searches without the back gesture, which only Android has', async () => {
  await open('/');
  // The router listens as well, but only from the start.
  const addEventListener = jest.spyOn(BackHandler, 'addEventListener');
  await fireEvent.changeText(screen.getByLabelText('Search cards'), 'agumon');
  expect(screen.getByRole('button', { name: /Box 1/ })).toBeOnTheScreen();
  expect(addEventListener).not.toHaveBeenCalled();
});

test('saves the image of a collection instead of sharing it', async () => {
  await open('/collection/box1/image');
  expect(await screen.findByRole('button', { name: 'Save image' })).toBeOnTheScreen();
});

test('says that Google Drive needs the Android app', async () => {
  await open('/settings');
  expect(screen.getByText(/only available in the Android app/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Open Google Drive' })).toBeNull();
});
