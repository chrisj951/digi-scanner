import { createCollection } from './collection';
import { loadCollections, saveCollections } from './collectionStore';

const mockDisk = new Map<string, string>();
let mockFailMove = false;

jest.mock('expo-file-system', () => ({
  Paths: { document: 'document' },
  File: class {
    name: string;
    constructor(_directory: string, name: string) {
      this.name = name;
    }
    get exists() {
      return mockDisk.has(this.name);
    }
    textSync() {
      return mockDisk.get(this.name);
    }
    writeSync(content: string) {
      mockDisk.set(this.name, content);
    }
    moveSync(target: { name: string }) {
      if (mockFailMove) throw new Error('Interrupted');
      mockDisk.set(target.name, mockDisk.get(this.name)!);
      mockDisk.delete(this.name);
    }
  },
}));

const first = [createCollection('1', 'Box 1')];
const second = [...first, createCollection('2', 'Box 2')];

beforeEach(() => {
  mockDisk.clear();
  mockFailMove = false;
});

test('starts without collections', () => {
  expect(loadCollections()).toEqual([]);
});

test('loads what was saved last', () => {
  saveCollections(first);
  saveCollections(second);
  expect(loadCollections()).toEqual(second);
  expect([...mockDisk.keys()]).toEqual(['collections.json']);
});

test('keeps the previous version when saving is interrupted', () => {
  saveCollections(first);
  mockFailMove = true;
  expect(() => saveCollections(second)).toThrow('Interrupted');
  expect(loadCollections()).toEqual(first);
});

test('recovers from the new file when the main one is missing or damaged', () => {
  mockFailMove = true;
  expect(() => saveCollections(second)).toThrow();
  expect(loadCollections()).toEqual(second);
  mockDisk.set('collections.json', '{ damaged');
  expect(loadCollections()).toEqual(second);
});

test.each(['{ damaged', '{"version":1}'])('fails rather than losing data: %s', (content) => {
  mockDisk.set('collections.json', content);
  expect(() => loadCollections()).toThrow();
});
