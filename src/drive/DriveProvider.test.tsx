import { act, fireEvent, renderHook } from '@testing-library/react-native';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { Alert, AppState, Switch, type AppStateStatus } from 'react-native';

import { changeCollection, createCollection, type Collection } from '../collections/collection';
import { toSavedVersion } from './autoSave';
import { useDrive } from './DriveProvider';
import {
  deleteFromDrive,
  isStoredIn,
  listDriveFiles,
  loadFromDrive,
  saveToDrive,
  type DriveFile,
} from './driveFiles';
import { loadDriveSettings, saveDriveSettings } from './driveSettings';
import { connectAccount, getAccount, isGoogleAvailable } from './googleAccount';

const mockLoad = jest.fn();

jest.mock('../collections/collectionStore', () => ({
  loadCollections: () => mockLoad(),
  saveCollections: jest.fn(),
}));
jest.mock('../screens/ScannerScreen', () => ({ ScannerScreen: () => null }));
jest.mock('./driveSettings', () => ({
  loadDriveSettings: jest.fn(),
  saveDriveSettings: jest.fn(),
}));
jest.mock('./googleAccount', () => ({
  isGoogleAvailable: jest.fn(),
  getAccount: jest.fn(),
  connectAccount: jest.fn(),
  disconnectAccount: jest.fn(),
}));
jest.mock('./driveFiles', () => ({
  DriveError: jest.requireActual('./driveFiles').DriveError,
  listDriveFiles: jest.fn(),
  isStoredIn: jest.fn(),
  saveToDrive: jest.fn(),
  loadFromDrive: jest.fn(),
  deleteFromDrive: jest.fn(),
}));

const agumon = { number: 'BT1-010', name: 'Agumon' };
const box1 = changeCollection(createCollection('box1', 'Box 1'), { type: 'scanned', card: agumon });
const longerBox1 = changeCollection(box1, { type: 'copyAdded' });
const box2 = createCollection('box2', 'Box 2');
const fileOf = ({ id, name, scans }: Collection, savedAt: number): DriveFile => ({
  fileId: `file-${id}`,
  collectionId: id,
  name,
  cardCount: scans.length,
  savedAt,
});
const savedOf = (collection: Collection, savedAt: number) => ({
  [collection.id]: toSavedVersion(collection, fileOf(collection, savedAt)),
});

/** What is on the simulated Drive. */
let drive: DriveFile[];
let changeAppState: (state: AppStateStatus) => void;
let alert: jest.SpyInstance;

const open = (initialUrl = '/') => renderRouter('./src/app', { initialUrl });
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const answerAlert = (action: string) =>
  act(async () =>
    alert.mock.lastCall[2].find(({ text }: { text: string }) => text === action).onPress(),
  );
const savedNames = () => jest.mocked(saveToDrive).mock.calls.map(([{ name }]) => name);
const start = (saved = {}, autoSave = true) =>
  jest.mocked(loadDriveSettings).mockReturnValue({ autoSave, saved });
/** Changes Box 1 by removing its only card. */
const removeCard = async () => {
  await press(/Box 1/);
  await press('Remove card 1, Agumon');
  await testRouter.back();
};

// React Native loads this on first use, which fails once its own mocks are reset.
beforeAll(() => expect(Switch).toBeDefined());

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    changeAppState = listener as typeof changeAppState;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  drive = [];
  mockLoad.mockReturnValue([box1]);
  jest.mocked(isGoogleAvailable).mockReturnValue(true);
  jest.mocked(getAccount).mockResolvedValue('tamer@example.com');
  jest.mocked(listDriveFiles).mockImplementation(async () => drive);
  jest.mocked(saveToDrive).mockImplementation(async (collection) => {
    const file = fileOf(collection, 100 + jest.mocked(saveToDrive).mock.calls.length);
    drive = [file, ...drive.filter(({ fileId }) => fileId !== file.fileId)];
    return file;
  });
});
afterEach(() => jest.useRealTimers());

test('explains when the provider is missing', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(renderHook(() => useDrive())).rejects.toThrow(
    'useDrive must be used inside a DriveProvider',
  );
});

test.each([
  ['the setting is off', false, true],
  ['Google is not available', true, false],
])('does not save by itself when %s', async (_, autoSave, isAvailable) => {
  start({}, autoSave);
  jest.mocked(isGoogleAvailable).mockReturnValue(isAvailable);
  await open();
  await pass(60_000);
  await act(async () => changeAppState('background'));
  expect(listDriveFiles).not.toHaveBeenCalled();
});

test('can be switched on, and then saves everything that is not on Drive', async () => {
  start({}, false);
  mockLoad.mockReturnValue([box1, box2]);
  await open('/drive');
  const toggle = () => screen.getByRole('switch', { name: 'Save changes automatically' });
  await fireEvent(toggle(), 'valueChange', true);
  expect(saveDriveSettings).toHaveBeenLastCalledWith({ autoSave: true, saved: {} });
  expect(screen.getAllByText('Changes not saved yet')).toHaveLength(2);
  await pass(5000);
  expect(savedNames()).toEqual(['Box 1', 'Box 2']);
  expect(screen.queryByText('Changes not saved yet')).toBeNull();
  expect(saveDriveSettings).toHaveBeenLastCalledWith({
    autoSave: true,
    saved: { ...savedOf(box1, 101), ...savedOf(box2, 102) },
  });
  await pass(60_000);
  expect(saveToDrive).toHaveBeenCalledTimes(2);
});

test('replaces its own file once changes have stopped', async () => {
  drive = [fileOf(box1, 1)];
  start(savedOf(box1, 1));
  await open();
  await pass(60_000);
  expect(listDriveFiles).not.toHaveBeenCalled();
  await removeCard();
  await pass(4000);
  expect(saveToDrive).not.toHaveBeenCalled();
  await pass(1000);
  expect(saveToDrive).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'box1', scans: [] }),
    fileOf(box1, 1),
  );
  expect(isStoredIn).not.toHaveBeenCalled();
});

test('saves right away when the app is left', async () => {
  start();
  await open();
  await act(async () => changeAppState('background'));
  expect(savedNames()).toEqual(['Box 1']);
});

test('recognizes a file that is already the same', async () => {
  drive = [fileOf(box1, 1)];
  start();
  jest.mocked(isStoredIn).mockResolvedValue(true);
  await open();
  await pass(5000);
  expect(saveToDrive).not.toHaveBeenCalled();
  expect(saveDriveSettings).toHaveBeenLastCalledWith({ autoSave: true, saved: savedOf(box1, 1) });
});

test('tries again when the app is opened again, not all the time', async () => {
  start();
  jest.mocked(listDriveFiles).mockRejectedValueOnce(new Error('Offline'));
  await open();
  await pass(60_000);
  expect(listDriveFiles).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/not saved to Google Drive yet/)).toBeOnTheScreen();
  await act(async () => changeAppState('active'));
  await pass(5000);
  expect(savedNames()).toEqual(['Box 1']);
  expect(screen.queryByText(/not saved to Google Drive yet/)).toBeNull();
});

test('asks to connect again when the account is gone, and then continues', async () => {
  start(savedOf(box2, 1));
  jest.mocked(getAccount).mockResolvedValue(null);
  jest.mocked(connectAccount).mockResolvedValue('tamer@example.com');
  await open('/drive');
  await pass(5000);
  expect(screen.getByText('Connect Google Drive again to keep saving.')).toBeOnTheScreen();
  jest.mocked(getAccount).mockResolvedValue('tamer@example.com');
  await press('Connect Google Drive');
  expect(saveDriveSettings).toHaveBeenLastCalledWith({ autoSave: true, saved: {} });
  await pass(5000);
  expect(savedNames()).toEqual(['Box 1']);
});

describe('when the file on Drive was changed by something else', () => {
  beforeEach(async () => {
    drive = [fileOf(longerBox1, 2)];
    start(savedOf(createCollection('box1', 'Box 1'), 1));
    jest.mocked(isStoredIn).mockResolvedValue(false);
    await open();
    await pass(60_000);
    expect(saveToDrive).not.toHaveBeenCalled();
    expect(screen.getByText(/Choose which version to keep/)).toBeOnTheScreen();
    await press('Open Google Drive');
    expect(screen.getByText(/Also changed on Drive/)).toBeOnTheScreen();
  });
  afterEach(() => expect(screen.queryByText(/Also changed on Drive/)).toBeNull());

  test('keeps the version on this phone if the user saves it', async () => {
    await press('Save Box 1 to Drive');
    await answerAlert('Replace');
    expect(saveToDrive).toHaveBeenCalledWith(box1, fileOf(longerBox1, 2));
  });

  test('keeps the version on Drive if the user loads it', async () => {
    jest.mocked(loadFromDrive).mockResolvedValue(longerBox1);
    await press('Load Box 1 from Drive');
    await answerAlert('Replace');
    await pass(60_000);
    expect(screen.getByText('This phone: 2 cards')).toBeOnTheScreen();
    expect(saveToDrive).not.toHaveBeenCalled();
  });

  test('saves the version on this phone after the one on Drive is deleted', async () => {
    await press('Delete Box 1 from Drive');
    expect(alert.mock.lastCall[1]).toMatch(/saved again when you change it/);
    jest.mocked(deleteFromDrive).mockImplementation(async () => void (drive = []));
    await answerAlert('Delete');
    expect(screen.getByText('Changes not saved yet')).toBeOnTheScreen();
    await act(async () => changeAppState('active'));
    await pass(5000);
    expect(saveToDrive).toHaveBeenCalledWith(box1, null);
  });
});

test('waits while the user decides about replacing something', async () => {
  drive = [fileOf(longerBox1, 1)];
  start(savedOf(longerBox1, 1));
  await open('/drive');
  await press('Load Box 1 from Drive');
  await pass(60_000);
  await act(async () => changeAppState('background'));
  expect(saveToDrive).not.toHaveBeenCalled();
  await answerAlert('Cancel');
  await pass(5000);
  expect(saveToDrive).toHaveBeenCalledTimes(1);
});
