import { countStars } from './countStars';
import starAreas from './fixtures/starAreas.json';
import { STAR_AREA_HEIGHT, STAR_AREA_WIDTH } from './readStarArea';

const decode = (pixels: string) => Uint8Array.from(Buffer.from(pixels, 'base64'));

/**
 * Some are made from images of cards, tilted, blurred and darkened to look like they do in the
 * camera. The others are from a phone. `setup` is explained in `scripts/replay-recordings.mjs`.
 */
test.each(starAreas.map(({ card, stars, pixels }) => [card, stars, pixels] as const))(
  'counts the stars on %s: %s',
  (_card, stars, pixels) => {
    expect(countStars(decode(pixels))).toBe(stars);
  },
);

test('counts the same stars in dark and bright pictures, and with colors inverted', () => {
  for (const { stars, pixels } of starAreas) {
    const area = decode(pixels);
    expect(countStars(area.map((value) => value / 3))).toBe(stars);
    expect(countStars(area.map((value) => 255 - value))).toBe(stars);
  }
});

test('finds no stars on a perfectly plain background', () => {
  const { pixels } = starAreas.find(({ card }) => card === 'BT17-102')!;
  const area = decode(pixels);
  // Everything left of the rarity, which starts about here.
  const plain = area.map((value, i) => (Math.floor(i / 3) % STAR_AREA_WIDTH < 32 ? 200 : value));
  expect(countStars(plain)).toBe(0);
});

test('does not guess when something else is in the place of the stars', () => {
  const { pixels } = starAreas.find(({ card }) => card === 'BT17-102')!;
  const covered = decode(pixels).map((value, i) => {
    const x = Math.floor(i / 3) % STAR_AREA_WIDTH;
    return x < 32 ? (x % 4 < 2 ? 0 : 255) : value;
  });
  expect(countStars(covered)).toBeNull();
});

test('does not guess without a rarity', () => {
  const size = STAR_AREA_WIDTH * STAR_AREA_HEIGHT * 3;
  expect(countStars(new Uint8Array(size).fill(120))).toBeNull();
  expect(countStars(Uint8Array.from({ length: size }, (_, i) => (i * 7919) % 251))).toBeNull();
});
