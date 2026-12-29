import { loadDriveSettings, saveDriveSettings } from './driveSettings';

let mockContent: string | null;
let mockFailWrites: boolean;

jest.mock('expo-file-system', () => ({
  Paths: { document: 'document' },
  File: class {
    get exists() {
      return mockContent !== null;
    }
    textSync() {
      return mockContent;
    }
    writeSync(content: string) {
      if (mockFailWrites) throw new Error('Disk full');
      mockContent = content;
    }
  },
}));

const off = { autoSave: false, saved: {}, deleted: [] };
let warn: jest.SpyInstance;

beforeEach(() => {
  mockContent = null;
  mockFailWrites = false;
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('does not save automatically at first', () => {
  expect(loadDriveSettings()).toEqual(off);
  expect(warn).not.toHaveBeenCalled();
});

test('loads what was saved', () => {
  const settings = {
    autoSave: true,
    saved: { box1: { savedAt: 1, content: '{}' } },
    deleted: ['box2'],
  };
  saveDriveSettings(settings);
  expect(loadDriveSettings()).toEqual(settings);
});

test('loads settings from before deletions were remembered', () => {
  mockContent = '{"autoSave":true,"saved":{}}';
  expect(loadDriveSettings()).toEqual({ autoSave: true, saved: {}, deleted: [] });
});

test.each(['{ damaged', '{}'])('is off when the settings are unusable: %s', (content) => {
  mockContent = content;
  expect(loadDriveSettings()).toEqual(off);
});

test('continues when the settings cannot be saved', () => {
  mockFailWrites = true;
  saveDriveSettings(off);
  expect(warn).toHaveBeenCalledTimes(1);
});
