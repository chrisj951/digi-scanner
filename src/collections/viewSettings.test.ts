import {
  loadLastTab,
  loadShowImages,
  loadShowPictures,
  saveLastTab,
  saveShowImages,
  saveShowPictures,
} from './viewSettings';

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

let warn: jest.SpyInstance;

beforeEach(() => {
  mockContent = null;
  mockFailWrites = false;
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('shows a list at first', () => {
  expect(loadShowImages()).toBe(false);
  expect(warn).not.toHaveBeenCalled();
});

test('remembers the last choice', () => {
  saveShowImages(true);
  expect(loadShowImages()).toBe(true);
  saveShowImages(false);
  expect(loadShowImages()).toBe(false);
});

test('remembers the last tab, separately from the other choice', () => {
  expect(loadLastTab()).toBe('index');
  saveShowImages(true);
  saveLastTab('cards');
  expect(loadLastTab()).toBe('cards');
  saveShowImages(false);
  expect(loadLastTab()).toBe('cards');
  saveLastTab('index');
  expect(loadLastTab()).toBe('index');
});

test('shows pictures of collections until they are turned off', () => {
  expect(loadShowPictures()).toBe(true);
  saveShowPictures(false);
  saveShowImages(true);
  expect(loadShowPictures()).toBe(false);
  saveShowPictures(true);
  expect(loadShowPictures()).toBe(true);
});

test.each(['{ damaged', '{}'])(
  'uses the defaults when the settings are unusable: %s',
  (content) => {
    mockContent = content;
    expect(loadShowImages()).toBe(false);
    expect(loadShowPictures()).toBe(true);
    expect(loadLastTab()).toBe('index');
  },
);

test('continues when the choice cannot be saved', () => {
  mockFailWrites = true;
  saveShowImages(true);
  expect(warn).toHaveBeenCalledTimes(1);
});
