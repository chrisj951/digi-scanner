import { loadShowImages, saveShowImages } from './viewSettings';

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

test.each(['{ damaged', '{}'])('shows a list when the settings are unusable: %s', (content) => {
  mockContent = content;
  expect(loadShowImages()).toBe(false);
});

test('continues when the choice cannot be saved', () => {
  mockFailWrites = true;
  saveShowImages(true);
  expect(warn).toHaveBeenCalledTimes(1);
});
