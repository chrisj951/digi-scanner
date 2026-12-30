import { countStars } from './countStars';
import starAreas from './fixtures/starAreas.json';
import { STAR_AREA_HEIGHT, STAR_AREA_WIDTH } from './readStarArea';

const decode = (pixels: string) => [...Buffer.from(pixels, 'base64')];

/** Made from images of cards, tilted, blurred and darkened to look like they do in the camera. */
test.each(starAreas.map(({ card, stars, pixels }) => [card, stars, pixels] as const))(
  'counts the stars on %s: %s',
  (_card, stars, pixels) => {
    // The last one has "SP" where others have their stars.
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

test('does not guess without a rarity', () => {
  const size = STAR_AREA_WIDTH * STAR_AREA_HEIGHT * 3;
  expect(countStars(Array(size).fill(120))).toBeNull();
  expect(countStars(Array.from({ length: size }, (_, i) => (i * 7919) % 251))).toBeNull();
});
