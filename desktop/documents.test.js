const fs = require('fs');
const os = require('os');
const path = require('path');

const { openDocuments } = require('./documents');

let folder;
let documents;

beforeEach(() => {
  folder = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'digi-scanner-')), 'documents');
  documents = openDocuments(folder);
});

afterEach(() => {
  jest.restoreAllMocks();
  fs.rmSync(path.dirname(folder), { recursive: true });
});

const busy = () => {
  throw Object.assign(new Error('Busy'), { code: 'EPERM' });
};

test('keeps files, also when opened again', () => {
  expect(documents.exists('collections.json')).toBe(false);
  documents.write('collections.json', 'Déjà vu');
  expect(openDocuments(folder).exists('collections.json')).toBe(true);
  expect(openDocuments(folder).read('collections.json')).toBe('Déjà vu');
});

test('replaces a file with another', () => {
  documents.write('collections.json', 'old');
  documents.write('collections.new.json', 'new');
  documents.replace('collections.new.json', 'collections.json');
  expect(documents.read('collections.json')).toBe('new');
  expect(documents.exists('collections.new.json')).toBe(false);
});

test('waits for a file that something else is using', () => {
  documents.write('collections.new.json', 'new');
  jest.spyOn(fs, 'renameSync').mockImplementationOnce(busy);
  documents.replace('collections.new.json', 'collections.json');
  expect(documents.read('collections.json')).toBe('new');
});

test('keeps both files when one stays in use', () => {
  documents.write('collections.json', 'old');
  documents.write('collections.new.json', 'new');
  jest.spyOn(fs, 'renameSync').mockImplementation(busy);
  expect(() => documents.replace('collections.new.json', 'collections.json')).toThrow('Busy');
  expect(documents.read('collections.json')).toBe('old');
  expect(documents.read('collections.new.json')).toBe('new');
});

test('does not retry what can not work', () => {
  const rename = jest.spyOn(fs, 'renameSync');
  expect(() => documents.replace('missing.json', 'collections.json')).toThrow('ENOENT');
  expect(rename).toHaveBeenCalledTimes(1);
});

test.each(['../collections.json', 'C:\\collections.json', 'a/b.json', 'notes.txt'])(
  'refuses %s, which is not a document',
  (name) => {
    expect(() => documents.write(name, '')).toThrow('Not a document');
  },
);
