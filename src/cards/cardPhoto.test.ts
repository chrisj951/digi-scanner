import { photoIdOf } from './cardPhoto';

test('names the image by the number of stars', () => {
  expect(photoIdOf({ number: 'BT17-102' })).toBe('BT17-102');
  expect(photoIdOf({ number: 'BT17-102', stars: 1 })).toBe('BT17-102_P1');
  expect(photoIdOf({ number: 'BT17-102', stars: 2 })).toBe('BT17-102_P2');
});

test('prefers the art that was picked by hand', () => {
  expect(photoIdOf({ number: 'P-035', art: 4 })).toBe('P-035_P4');
  expect(photoIdOf({ number: 'BT20-056', art: 1 })).toBe('BT20-056_P1');
});

test('knows the cards whose first alternate art has no star', () => {
  expect(photoIdOf({ number: 'BT20-056', stars: 1 })).toBe('BT20-056_P5');
});

test('knows which art has "SP"', () => {
  expect(photoIdOf({ number: 'BT17-018', stars: 'SP' })).toBe('BT17-018_P2');
  expect(photoIdOf({ number: 'EX13-016', stars: 'SP' })).toBe('EX13-016_P3');
  expect(photoIdOf({ number: 'BT16-046', stars: 'SP' })).toBe('BT16-046_P1');
});
