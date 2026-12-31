import { readFileSync } from 'node:fs';

/**
 * What the characters of card numbers look like in images that are 430 pixels wide: 15 rows of
 * brightness from 0 (background) to 9. They are averages over many cards. Characters that are
 * missing, as few cards have them, are left blank.
 */
const GLYPHS = JSON.parse(readFileSync(new URL('numberGlyphs.json', import.meta.url), 'utf8'));
const HEIGHT = 15;
const MIDDLE = 7;
const BLANK = { width: 7, pixels: '0'.repeat(7 * HEIGHT) };

/** Where the number ends, which is further to the left if the rarity is next to it. */
const RIGHT = [...range(370, 388), ...range(394, 403)];
/** This depends on the kind of card and its art. */
const Y = { from: 425, to: 588 };

function range(from, to) {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

function drawNumber(number) {
  const glyphs = [...number].map((character) => GLYPHS[character] ?? BLANK);
  // Two ones in a row are further apart.
  const gaps = [...number].map((_, i) => (number.slice(i - 1, i + 1) === '11' ? 1 : 0));
  const width = glyphs.reduce((sum, glyph, i) => sum + glyph.width + gaps[i], 0);
  const pixels = new Float32Array(width * HEIGHT);
  let left = 0;
  glyphs.forEach((glyph, index) => {
    left += gaps[index];
    for (let i = 0; i < glyph.pixels.length; i++) {
      const row = Math.floor(i / glyph.width);
      pixels[row * width + left + (i % glyph.width)] = Number(glyph.pixels[i]);
    }
    left += glyph.width;
  });
  const average = pixels.reduce((sum, value) => sum + value, 0) / pixels.length;
  const drawn = pixels.map((value) => value - average);
  const length = Math.hypot(...drawn);
  return { width, pixels: drawn.map((value) => value / length) };
}

/**
 * Finds a card number in the image of its card, which is given as brightness values and has to be
 * 430 pixels wide. Returns its ends and how similar it is, from 0 to 1. The text can be brighter or
 * darker than what is behind it.
 */
export function locateCardNumber(number, { width, height, pixels }) {
  const text = drawNumber(number);
  let best = { similarity: 0 };
  for (let y = Y.from; y <= Math.min(Y.to, height - HEIGHT + MIDDLE); y++) {
    for (const right of RIGHT) {
      const start = (y - MIDDLE) * width + right - text.width;
      let sum = 0;
      let squares = 0;
      let product = 0;
      for (let row = 0; row < HEIGHT; row++) {
        for (let column = 0; column < text.width; column++) {
          const value = pixels[start + row * width + column];
          sum += value;
          squares += value * value;
          product += value * text.pixels[row * text.width + column];
        }
      }
      const variance = squares - (sum * sum) / text.pixels.length;
      const similarity = Math.abs(product) / Math.sqrt(Math.max(variance, 1));
      if (similarity > best.similarity) best = { left: right - text.width, right, y, similarity };
    }
  }
  return best;
}
