import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { changeCollection, createCollection, type Collection } from '../collections/collection';
import {
  deleteFromDrive,
  DriveError,
  listDriveFiles,
  loadFromDrive,
  saveToDrive,
} from '../drive/driveFiles';
import { connectAccount, disconnectAccount, getAccount } from '../drive/googleAccount';

const mockLoad = jest.fn();
const mockSave = jest.fn();

jest.mock('../collections/collectionStore', () => ({
  loadCollections: () => mockLoad(),
  saveCollections: (collections: unknown) => mockSave(collections),
}));
jest.mock('./ScannerScreen', () => ({ ScannerScreen: () => null }));
jest.mock('../drive/googleAccount', () => ({
  isGoogleAvailable: () => true,
  getAccount: jest.fn(),
  connectAccount: jest.fn(),
  disconnectAccount: jest.fn(),
}));
jest.mock('../drive/driveFiles', () => ({
  DriveError: jest.requireActual('../drive/driveFiles').DriveError,
  listDriveFiles: jest.fn(),
  saveToDrive: jest.fn(),
  loadFromDrive: jest.fn(),
  deleteFromDrive: jest.fn(),
}));

const box = (id: string, name: string, cards: number): Collection =>
  Array.from({ length: cards }).reduce<Collection>(
    (collection) =>
      changeCollection(collection, {
        type: 'scanned',
        card: { number: 'BT1-010', name: 'Agumon' },
      }),
    createCollection(id, name),
  );
const fileOf = ({ id, name, scans }: Collection) => ({
  fileId: `file-${id}`,
  collectionId: id,
  name,
  cardCount: scans.length,
  savedAt: Date.parse('2026-12-28T12:00:00Z'),
});

const box1 = box('box1', 'Box 1', 3);
const box2 = box('box2', 'Box 2', 1);
const box3 = box('box3', 'Box 3', 5);
const olderBox1 = fileOf(box('box1', 'Box 1', 2));

const open = () => renderRouter('./src/app', { initialUrl: '/drive' });
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
let alert: jest.SpyInstance;
const answerAlert = (action: string) =>
  act(async () =>
    alert.mock.lastCall[2].find(({ text }: { text: string }) => text === action).onPress(),
  );

beforeEach(() => {
  jest.resetAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockLoad.mockReturnValue([box1, box2]);
  jest.mocked(getAccount).mockResolvedValue('tamer@example.com');
  jest.mocked(listDriveFiles).mockResolvedValue([olderBox1, fileOf(box3)]);
});

test('connects and disconnects an account', async () => {
  jest.mocked(getAccount).mockResolvedValue(null);
  jest.mocked(connectAccount).mockResolvedValueOnce(null).mockResolvedValueOnce('me@example.com');
  await open();
  await press('Connect Google Drive');
  expect(listDriveFiles).not.toHaveBeenCalled();
  await press('Connect Google Drive');
  expect(screen.getByText('Connected to me@example.com')).toBeOnTheScreen();
  expect(screen.getByText('Box 3')).toBeOnTheScreen();
  await press('Disconnect');
  expect(disconnectAccount).toHaveBeenCalledTimes(1);
  expect(button('Connect Google Drive')).toBeEnabled();
  expect(screen.queryByText('Box 3')).toBeNull();
});

test('shows what is on the phone and what is on Drive', async () => {
  await open();
  expect(screen.getByText('This phone: 3 cards')).toBeOnTheScreen();
  expect(screen.getByText(/^Drive: 2 cards, .*2026/)).toBeOnTheScreen();
  expect(screen.getByText('Drive: not saved')).toBeOnTheScreen();
  expect(screen.getByText('This phone: not here')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Save Box 3 to Drive' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Load Box 2 from Drive' })).toBeNull();
});

test('says when there is nothing anywhere', async () => {
  mockLoad.mockReturnValue([]);
  jest.mocked(listDriveFiles).mockResolvedValue([]);
  await open();
  expect(screen.getByText(/No collections on this phone or on Drive/)).toBeOnTheScreen();
});

test('saves a new collection right away, one thing at a time', async () => {
  let finish!: () => void;
  jest.mocked(saveToDrive).mockReturnValue(
    new Promise((resolve) => (finish = () => resolve(fileOf(box2)))),
  );
  await open();
  await press('Save Box 2 to Drive');
  expect(saveToDrive).toHaveBeenCalledWith(box2, null);
  expect(screen.getByText('Saving Box 2…')).toBeOnTheScreen();
  expect(button('Save Box 1 to Drive')).toBeDisabled();
  await act(async () => finish());
  expect(screen.queryByText('Drive: not saved')).toBeNull();
  expect(button('Load Box 2 from Drive')).toBeEnabled();
  expect(button('Load Box 1 from Drive')).toBeEnabled();
});

test('replaces a copy on Drive only after confirmation', async () => {
  jest.mocked(saveToDrive).mockResolvedValue(fileOf(box1));
  await open();
  await press('Save Box 1 to Drive');
  expect(alert.mock.lastCall[1]).toBe('The copy on Drive has 2 cards, this phone has 3 cards.');
  expect(saveToDrive).not.toHaveBeenCalled();
  await answerAlert('Replace');
  expect(saveToDrive).toHaveBeenCalledWith(box1, olderBox1);
  expect(screen.getByText(/^Drive: 3 cards/)).toBeOnTheScreen();
  expect(screen.queryByText(/^Drive: 2 cards/)).toBeNull();
});

test('loads a collection that is not on the phone', async () => {
  jest.mocked(loadFromDrive).mockResolvedValue(box3);
  await open();
  await press('Load Box 3 from Drive');
  expect(mockSave).toHaveBeenLastCalledWith([box1, box2, box3]);
  expect(button('Save Box 3 to Drive')).toBeEnabled();
});

test('replaces a collection on the phone only after confirmation', async () => {
  const older = box('box1', 'Box 1', 2);
  jest.mocked(loadFromDrive).mockResolvedValue(older);
  await open();
  await press('Load Box 1 from Drive');
  expect(alert.mock.lastCall[0]).toBe('Replace Box 1 on this phone?');
  expect(loadFromDrive).not.toHaveBeenCalled();
  await answerAlert('Replace');
  expect(mockSave).toHaveBeenLastCalledWith([older, box2]);
});

test('deletes only the copy on Drive, after confirmation', async () => {
  await open();
  await press('Delete Box 1 from Drive');
  expect(deleteFromDrive).not.toHaveBeenCalled();
  await answerAlert('Delete');
  expect(deleteFromDrive).toHaveBeenCalledWith(olderBox1);
  expect(screen.getAllByText('Drive: not saved')).toHaveLength(2);
  expect(screen.getByText('This phone: 3 cards')).toBeOnTheScreen();
  expect(mockSave).not.toHaveBeenCalled();
});

test('explains failures, and recovers by refreshing', async () => {
  jest.mocked(listDriveFiles).mockRejectedValueOnce(new Error('Offline'));
  await open();
  expect(screen.getByText(/Check your connection/)).toBeOnTheScreen();
  expect(screen.queryByText('Box 1')).toBeNull();
  await press('Refresh');
  expect(screen.queryByText(/Check your connection/)).toBeNull();
  expect(screen.getByText('Box 1')).toBeOnTheScreen();

  jest.mocked(saveToDrive).mockRejectedValue(new DriveError(403, 'Storage is full'));
  await press('Save Box 2 to Drive');
  expect(screen.getByText('Google Drive refused this: Storage is full')).toBeOnTheScreen();
  expect(screen.getByText('Drive: not saved')).toBeOnTheScreen();
});
