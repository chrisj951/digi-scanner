const path = require('path');

const { findWebFile } = require('./webFiles');

const find = (url) => path.relative(__dirname, findWebFile(__dirname, url));

test('finds an exported file', () => {
  expect(find('app://digi-scanner/webFiles.js?platform=web')).toBe('webFiles.js');
});

test('answers with the page for screens', () => {
  expect(find('app://digi-scanner/')).toBe('index.html');
  expect(find('app://digi-scanner/collection/1')).toBe('index.html');
});

test('serves nothing outside of the folder', () => {
  expect(find('app://digi-scanner/%2e%2e%2fpackage.json')).toBe('index.html');
  expect(find('app://digi-scanner/..%5Cpackage.json')).toBe('index.html');
});
