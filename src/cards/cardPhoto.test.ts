import { photoIdOf } from './cardPhoto';

test('names the image by the number of stars', () => {
  expect(photoIdOf({ number: 'BT17-102' })).toBe('BT17-102');
  expect(photoIdOf({ number: 'BT17-102', stars: 1 })).toBe('BT17-102_P1');
  expect(photoIdOf({ number: 'BT17-102', stars: 2 })).toBe('BT17-102_P2');
});

test('knows the cards whose first alternate art has no star', () => {
  expect(photoIdOf({ number: 'BT20-056', stars: 1 })).toBe('BT20-056_P5');
});
