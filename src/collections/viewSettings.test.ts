import {
  loadLastTab,
  loadShowCollectionImages,
  loadShowDeckImages,
  loadShowPictures,
  saveLastTab,
  saveShowCollectionImages,
  saveShowDeckImages,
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

test('shows collections as a list and decks as images at first', () => {
  expect(loadShowCollectionImages()).toBe(false);
  expect(loadShowDeckImages()).toBe(true);
  expect(warn).not.toHaveBeenCalled();
});

test('remembers the last choice for collections and decks separately', () => {
  saveShowCollectionImages(true);
  expect(loadShowCollectionImages()).toBe(true);
  expect(loadShowDeckImages()).toBe(true);
  saveShowDeckImages(false);
  expect(loadShowCollectionImages()).toBe(true);
  expect(loadShowDeckImages()).toBe(false);
  saveShowCollectionImages(false);
  saveShowDeckImages(true);
  expect(loadShowCollectionImages()).toBe(false);
  expect(loadShowDeckImages()).toBe(true);
});

test('remembers the last tab, separately from the other choice', () => {
  expect(loadLastTab()).toBe('index');
  saveShowCollectionImages(true);
  saveLastTab('cards');
  expect(loadLastTab()).toBe('cards');
  saveShowCollectionImages(false);
  expect(loadLastTab()).toBe('cards');
  saveLastTab('decks');
  expect(loadLastTab()).toBe('decks');
  saveLastTab('index');
  expect(loadLastTab()).toBe('index');
});

test('shows pictures of collections until they are turned off', () => {
  expect(loadShowPictures()).toBe(true);
  saveShowPictures(false);
  saveShowCollectionImages(true);
  expect(loadShowPictures()).toBe(false);
  saveShowPictures(true);
  expect(loadShowPictures()).toBe(true);
});

test.each(['{ damaged', '{}'])(
  'uses the defaults when the settings are unusable: %s',
  (content) => {
    mockContent = content;
    expect(loadShowCollectionImages()).toBe(false);
    expect(loadShowDeckImages()).toBe(true);
    expect(loadShowPictures()).toBe(true);
    expect(loadLastTab()).toBe('index');
  },
);

test('continues when the choice cannot be saved', () => {
  mockFailWrites = true;
  saveShowCollectionImages(true);
  expect(warn).toHaveBeenCalledTimes(1);
});
